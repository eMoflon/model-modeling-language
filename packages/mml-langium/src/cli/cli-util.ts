import type {AstNode, LangiumDocument} from 'langium';
import type {LangiumServices} from 'langium/lsp';
import {URI} from 'langium';
import * as path from 'node:path';
import * as fs from 'node:fs';

/**
 * Types of path targets
 */
export enum GeneratorTargetType {
    FILE,
    DIRECTORY
}

/**
 * Resolve the target type of a given path
 * @param targetName
 */
export function getTargetType(targetName: string): GeneratorTargetType {
    if (!fs.existsSync(targetName)) {
        throw new Error(`Target ${targetName} does not exist.`);
    }
    if (fs.lstatSync(targetName).isDirectory()) {
        return GeneratorTargetType.DIRECTORY
    }
    return GeneratorTargetType.FILE
}

/**
 * Get a list of all subordinate files with respect to a list of file extensions
 * @param targetName Base path
 * @param extensions List of file extensions
 */
export function getFilesInDirRecursive(targetName: string, extensions: string[]): string[] {
    const fileNames: string[] = []
    fs.readdirSync(targetName).forEach(filePath => {
        const fullPath = path.join(targetName, filePath)
        if (fs.lstatSync(fullPath).isDirectory()) {
            fileNames.push(...getFilesInDirRecursive(fullPath, extensions))
        }
        if (extensions.includes(path.extname(fullPath))) {
            fileNames.push(fullPath)
        }
    });
    return fileNames
}

/**
 * Get all files in a directory
 * @param dir Directory path
 */
export async function getFiles(dir: string): Promise<string[]> {
    const dirents = await fs.promises.readdir(dir, {withFileTypes: true});
    const files = await Promise.all(dirents.map((dirent) => {
        const res = path.resolve(dir, dirent.name);
        return dirent.isDirectory() ? getFiles(res) : res;
    }));
    return Array.prototype.concat(...files) as string[];
}

/**
 * Extract the content of all given Files, create Langium Documents and run the builder
 * with all validation checks.
 * In case of validation errors, show their origin, return the documents otherwise
 * @param fileNames List of filepaths
 * @param services Langium services
 */
export async function extractDocuments(fileNames: string[], services: LangiumServices): Promise<LangiumDocument[]> {
    const extensions = services.LanguageMetaData.fileExtensions;

    const documents: LangiumDocument[] = []
    for (const fileName of fileNames) {
        if (!extensions.includes(path.extname(fileName))) {
            throw new Error(`Please choose a file with one of these extensions: ${extensions}.`);
        }

        if (!fs.existsSync(fileName)) {
            throw new Error(`File ${fileName} does not exist.`);
        }

        const document = await services.shared.workspace.LangiumDocuments.getOrCreateDocument(URI.file(path.resolve(fileName)));
        documents.push(document)
    }

    await services.shared.workspace.DocumentBuilder.build(documents, {validation: true});

    const validationErrorMessages: string[] = [];
    for (const document of documents) {
        const validationErrors = (document.diagnostics ?? []).filter(e => e.severity === 1);
        if (validationErrors.length > 0) {
            validationErrorMessages.push(`There are validation errors in document ${document.uri.toString()}:`);
            for (const validationError of validationErrors) {
                validationErrorMessages.push(
                    `line ${validationError.range.start.line + 1}: ${validationError.message} [${document.textDocument.getText(validationError.range)}]`
                );
            }
        }
    }
    if (validationErrorMessages.length > 0) {
        throw new Error(validationErrorMessages.join('\n'));
    }

    return documents;
}

/**
 * Build a langium model for a given filepath and extract the root as given type
 * @param fileName Filepath
 * @param services Langium services
 */
export async function extractAstNode<T extends AstNode>(fileName: string, services: LangiumServices): Promise<T> {
    // @ts-ignore
    return (await extractDocuments([fileName], services)).at(0).parseResult.value as T
}

/**
 * Build langium models for all provided filepaths and extract all roots as given type
 * @param fileNames List of filepaths
 * @param services Langium services
 */
export async function extractAstNodes<T extends AstNode>(fileNames: string[], services: LangiumServices): Promise<T[]> {
    return (await extractDocuments(fileNames, services)).map(doc => doc.parseResult.value as T)
}

interface FilePathData {
    destination: string,
    name: string
}

/**
 * Based on a filepath, compute the default export destination, in case of no provided destination
 * @param filePath Filepath
 * @param destination (optional) destination
 */
export function extractDestinationAndName(filePath: string, destination: string | undefined): FilePathData {
    const name = path.basename(filePath, path.extname(filePath));
    return {
        destination: destination ?? path.join(path.dirname(filePath), 'generated'),
        name
    };
}
