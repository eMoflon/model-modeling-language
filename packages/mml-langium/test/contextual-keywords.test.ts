import {describe, expect, test} from "vitest";
import {EmptyFileSystem} from "langium";
import {parseDocument} from "langium/test";
import {Attribute, Class, isAttribute} from "../src/language/generated/ast.js";
import {createMmlAndGclServices} from "../src/language/main-module.js";
import {getModel, getValidation} from "./testutils.js";

describe('Contextual modifier keywords', () => {
    test('Modifier words can also be attribute names', async () => {
        const code = `
        package Test {
            class Entity {
                attribute string readonly;
                attribute string volatile;
                attribute string transient;
                attribute string unsettable;
                attribute string derived;
                attribute string unique;
                attribute string ordered;
                attribute string id {id readonly};
                attribute string resolve;
                attribute string containment;
            }
        }
        macro SetId[Test.Entity e] {
            e {
                id = "value"
            }
        }
        `;

        const model = await getModel(code);
        expect(model.$document?.parseResult.parserErrors).toEqual([]);

        const entity = model.packages[0].body[0] as Class;
        const idAttribute = entity.body.find(
            (element): element is Attribute => isAttribute(element) && element.name === 'id'
        );
        expect(idAttribute).toBeDefined();
        expect(idAttribute?.name).toBe('id');
        expect(idAttribute?.modifiers?.id).toBe(true);
        expect(idAttribute?.modifiers?.readonly).toBe(true);

        const validationResult = await getValidation(code);
        expect(validationResult.diagnostics).toHaveLength(0);
    });

    test('Modifier words can be identifiers in the other language parsers', async () => {
        const {gclServices, gmlServices} = createMmlAndGclServices(EmptyFileSystem);
        const gclDocument = await parseDocument(gclServices, 'pattern P { Test.Entity id {} }');
        const gmlDocument = await parseDocument(gmlServices, 'create node Test.Entity id();');

        expect(gclDocument.parseResult.parserErrors).toHaveLength(0);
        expect(gmlDocument.parseResult.parserErrors).toHaveLength(0);
    });
});
