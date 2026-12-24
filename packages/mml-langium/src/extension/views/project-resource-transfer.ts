import {URI} from "vscode-uri";

export const PROJECT_RESOURCE_MIME = "application/vnd.model-modeling-language.project-resources";

export enum ProjectResourceType {
    DIRECTORY,
    ECORE_RESOURCE,
    XMI_RESOURCE,
    GC_RESOURCE
}

export interface TransferredProjectResource {
    label: string;
    resourceUri: URI;
    resourceType: ProjectResourceType;
}

export async function readProjectResourceTransfer(
    transfer: Iterable<readonly [string, {asString(): PromiseLike<string>}]>
): Promise<TransferredProjectResource[]> {
    for (const [mime, item] of transfer) {
        if (mime === PROJECT_RESOURCE_MIME) {
            const content = await item.asString();
            if (content !== "") {
                return deserializeProjectResources(content);
            }
        }
    }
    throw new Error("Project resource transfer contains no data");
}

export function serializeProjectResources(resources: readonly {
    label: string;
    resourceUri: URI | undefined;
    resourceType: ProjectResourceType;
}[]): string {
    return JSON.stringify(resources.map(resource => {
        if (!resource.resourceUri) {
            throw new Error("Project resource has no URI");
        }
        return {
            label: resource.label,
            resourceUri: resource.resourceUri.toString(),
            resourceType: resource.resourceType
        };
    }));
}

export function deserializeProjectResources(content: string): TransferredProjectResource[] {
    const parsed: unknown = JSON.parse(content);
    if (!Array.isArray(parsed)) {
        throw new Error("Project resource transfer is not an array");
    }

    return parsed.map((item: unknown) => {
        if (typeof item !== "object" || item === null ||
            !("label" in item) || typeof item.label !== "string" ||
            !("resourceUri" in item) || typeof item.resourceUri !== "string" ||
            !("resourceType" in item) ||
            (item.resourceType !== ProjectResourceType.DIRECTORY &&
                item.resourceType !== ProjectResourceType.ECORE_RESOURCE &&
                item.resourceType !== ProjectResourceType.XMI_RESOURCE &&
                item.resourceType !== ProjectResourceType.GC_RESOURCE)) {
            throw new Error("Invalid project resource in transfer");
        }
        const resourceUri = URI.parse(item.resourceUri, true);
        if (resourceUri.scheme !== "file") {
            throw new Error("Project resource URI is not a file URI");
        }
        return {label: item.label, resourceUri, resourceType: item.resourceType};
    });
}
