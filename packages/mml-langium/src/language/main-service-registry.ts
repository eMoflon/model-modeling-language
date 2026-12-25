import {DefaultServiceRegistry, LangiumCoreServices, URI, UriUtils} from "langium";

export class MainServiceRegistry extends DefaultServiceRegistry {
    override getServices(uri: URI): LangiumCoreServices {
        if (UriUtils.extname(uri) === ".gmnb") {
            return super.getServices(uri.with({path: uri.path + ".gm"}));
        }
        return super.getServices(uri);
    }
}