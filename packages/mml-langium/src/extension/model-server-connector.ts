import {createClient, Client} from "@connectrpc/connect";
import {
    ModelServerConstraints,
    ModelServerEdits,
    ModelServerManagement,
    ModelServerPattern,
    ModelServerVisualization
} from "./generated/de/nexus/modelserver/ModelServer_pb.js";
import {createGrpcTransport} from "@connectrpc/connect-node";
import * as vscode from "vscode";

export type ClientCollection = {
    managementClient: Client<typeof ModelServerManagement>,
    patternClient: Client<typeof ModelServerPattern>,
    constraintClient: Client<typeof ModelServerConstraints>,
    editClient: Client<typeof ModelServerEdits>,
    visualizationClient: Client<typeof ModelServerVisualization>
}

export class ModelServerConnector {
    private _clients: ClientCollection | undefined;
    private readonly _logger;


    constructor(logger: vscode.OutputChannel) {
        this._logger = logger;
    }

    private initClients() {
        const transport = createGrpcTransport({
            baseUrl: "http://localhost:9090"
        });

        return {
            managementClient: createClient(ModelServerManagement, transport),
            patternClient: createClient(ModelServerPattern, transport),
            constraintClient: createClient(ModelServerConstraints, transport),
            editClient: createClient(ModelServerEdits, transport),
            visualizationClient: createClient(ModelServerVisualization, transport)
        };
    }

    public async terminate(): Promise<void> {
        if (this.clients != undefined && this.clients.managementClient != undefined) {
            return new Promise((resolve, reject) => {
                this.clients.managementClient.terminateServer({})
                    .then(val => {
                        this._clients = undefined;
                        resolve();
                    }).catch(reason => reject(reason));
            });
        }
        return Promise.reject("Unable to connect to the ModelServer!");
    }

    public log(msg: string) {
        this._logger.appendLine(msg);
    }

    get clients(): ClientCollection {
        if (this._clients == undefined) {
            this._clients = this.initClients();
        }
        return this._clients;
    }
}