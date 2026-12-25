import {describe, expect, test} from "vitest";
import {getSerialization} from "./testutils.js";

describe('Serializer tests', () => {
    test('test', async () => {
        const serialization = await getSerialization(`
        package A {
            class B {
                attribute int x;
                reference A.C z;
            }
            
            class C {
            }
        }
        
        macro T1[] {
            A.C works {
            }
            A.B test{
                x = 5
                z -> works
            }
        }
        
        macro T2[A.B x,A.C y] {
            x {
                x = 42
                z -> y
            }
        }
        
        macro T3[]{
            A.C reffing {
            }
        }
        
        instance gen {
            tuple x = T1[]
            A.C newref = T3[].reffing
            T2[x.test,newref]
        }
        `);

        const serialized = JSON.parse(serialization) as {
            instancegraph: {
                serializedInstances: Array<{
                    instances: Array<{
                        name: string;
                        references: Array<{name: string; referencedIds: string[]}>;
                    }>;
                }>;
            };
        };
        const testInstance = serialized.instancegraph.serializedInstances[0].instances.find(instance => instance.name === "test");
        const zReference = testInstance?.references.find(reference => reference.name === "z");

        expect(zReference?.referencedIds).toHaveLength(2);
        expect(new Set(zReference?.referencedIds).size).toBe(2);
    });

    test('test with loop', async () => {
        const serialization = await getSerialization(`
        package A {
            class B {
                attribute int x;
                reference A.C z;
            }
            
            class C {
                attribute int x = 0;
            }
        }
        
        macro T1[] {
            A.C w1 {
            }
            A.C w2 {
            }
            A.C w3 {
            }
            A.B test{
                x = 5
                z -> w1
                z -> w2
                z -> w3
            }
        }
        
        macro T2[A.C x]{
            x {
                x = 42
            }
        }
        
        instance gen {
            A.B test = T1[].test
            for test-z->child {
                T2[child]
            }
        }
        `);

        console.warn(serialization);
    });

    test('passes class variables through function arguments and returns', async () => {
        const serialization = await getSerialization(`
        package A {
            class Node {
            }

            class Link {
                reference A.Node target;
            }
        }

        macro CreateNode[] {
            A.Node node {
            }
        }

        macro CreateLink[A.Node target] {
            A.Link link {
                target -> target
            }
        }

        function forward(A.Node value) returns A.Node {
            return value
        }

        instance gen {
            A.Node original = CreateNode[].node
            A.Node forwarded = forward(original)
            CreateLink[forwarded]
        }
        `);

        const serialized = JSON.parse(serialization) as {
            instancegraph: {
                serializedInstances: Array<{
                    instances: Array<{
                        name: string;
                        referenceId: string;
                        references: Array<{name: string; referencedIds: string[]}>;
                    }>;
                }>;
            };
        };
        const instances = serialized.instancegraph.serializedInstances[0].instances;
        const node = instances.find(instance => instance.name === "node");
        const link = instances.find(instance => instance.name === "link");
        const target = link?.references.find(reference => reference.name === "target");

        expect(node).toBeDefined();
        expect(target?.referencedIds).toEqual([node?.referenceId]);
    });
});