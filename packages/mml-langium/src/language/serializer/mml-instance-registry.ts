import {ObjectInstance} from "./mml-instance-templates.js";
import {createUuid} from "../../shared/uuid.js";

/**
 * The MmlInstanceRegistry stores and resolves ids of created instances
 */
export class MmlInstanceRegistry {
    private knownInstances: Map<string, ObjectInstance> = new Map<string, ObjectInstance>()

    public getNewObjectId(obj: ObjectInstance): string {
        const newId: string = createUuid();
        this.knownInstances.set(newId, obj);
        return newId;
    }

    public resolve(objId: string): ObjectInstance | undefined {
        return this.knownInstances.get(objId);
    }
}