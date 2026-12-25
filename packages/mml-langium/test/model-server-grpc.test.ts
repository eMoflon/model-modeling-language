import {createServer, ServerHttp2Session} from "node:http2";
import {AddressInfo} from "node:net";
import {create, fromBinary, fromJsonString, toBinary, toJsonString} from "@bufbuild/protobuf";
import {afterAll, beforeAll, describe, expect, test, vi} from "vitest";
import type {OutputChannel} from "vscode";
import {EditChainRequestSchema, EditState} from "../src/extension/generated/de/nexus/modelserver/ModelServerEditStatements_pb.js";
import {GetConstraintsResponseSchema} from "../src/extension/generated/de/nexus/modelserver/ModelServerConstraints_pb.js";
import {ExportModelRequestSchema} from "../src/extension/generated/de/nexus/modelserver/ModelServerManagement_pb.js";
import {ModelServerConnector} from "../src/extension/model-server-connector.js";

const endpoint = vi.hoisted(() => ({url: ""}));

vi.mock("@connectrpc/connect-node", async (importOriginal) => {
    const original = await importOriginal<typeof import("@connectrpc/connect-node")>();
    return {
        ...original,
        createGrpcTransport: (options: Parameters<typeof original.createGrpcTransport>[0]) =>
            original.createGrpcTransport({...options, baseUrl: endpoint.url})
    };
});

function createLogger(): OutputChannel {
    return {
        name: "test", append: vi.fn(), appendLine: vi.fn(), replace: vi.fn(),
        clear: vi.fn(), show: vi.fn(), hide: vi.fn(), dispose: vi.fn()
    };
}

describe("Model Server gRPC compatibility", () => {
    const service = "/de.nexus.modelserver.proto.";
    const replies = new Map([
        [service + "ModelServerManagement/ExportModel", "080112026f6b1a042f746d70"],
        [service + "ModelServerManagement/TerminateServer", ""],
        [service + "ModelServerPattern/ListPatterns", "0a0150"],
        [service + "ModelServerConstraints/GetConstraints", "0a080a01541a01432001"],
        [service + "ModelServerEdits/RequestEdit", "12060a042a020801"],
        [service + "ModelServerVisualization/GetVisualization", "0a0a082a1206506572736f6e"]
    ]);
    const received: {path: string; contentType: string | undefined; body: Buffer}[] = [];
    const sessions = new Set<ServerHttp2Session>();
    const server = createServer();

    beforeAll(async () => {
        server.on("session", session => {
            sessions.add(session);
            session.on("close", () => sessions.delete(session));
        });
        server.on("stream", (stream, headers) => {
            const path = String(headers[":path"]);
            const chunks: Buffer[] = [];
            stream.on("data", chunk => chunks.push(Buffer.from(chunk)));
            stream.on("end", () => {
                received.push({path, contentType: headers["content-type"], body: Buffer.concat(chunks)});
                const reply = replies.get(path);
                if (reply === undefined) {
                    stream.respond({":status": 404});
                    stream.end();
                    return;
                }
                const body = Buffer.from(reply, "hex");
                const prefix = Buffer.alloc(5);
                prefix.writeUInt32BE(body.length, 1);
                stream.respond({":status": 200, "content-type": "application/grpc"}, {waitForTrailers: true});
                stream.on("wantTrailers", () => stream.sendTrailers({"grpc-status": "0"}));
                stream.end(Buffer.concat([prefix, body]));
            });
        });
        await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
        endpoint.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });

    afterAll(async () => {
        for (const session of sessions) session.destroy();
        await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    });

    test("exchanges standard gRPC messages with all Model Server services", async () => {
        const connector = new ModelServerConnector(createLogger());
        const clients = connector.clients;
        const exported = await clients.managementClient.exportModel({
            exportName: "test",
            exportPath: "out",
            exportWithIds: true
        });
        expect(exported).toMatchObject({success: true, message: "ok", exportedPath: "/tmp"});
        expect((await clients.patternClient.listPatterns({})).patterns).toEqual(["P"]);

        const constraints = await clients.constraintClient.getConstraints({});
        expect(constraints.constraints).toMatchObject([{title: "T", name: "C", violated: true}]);
        const constraintJson = toJsonString(GetConstraintsResponseSchema, constraints);
        expect(fromJsonString(GetConstraintsResponseSchema, constraintJson).constraints)
            .toMatchObject([{title: "T", name: "C", violated: true}]);

        const chainJson = '{"edits":[{"setAttributeRequest":{"node":{"nodeId":42},"attributeName":"name","attributeValue":"abc"}}]}';
        const editChain = fromJsonString(EditChainRequestSchema, chainJson);
        expect(JSON.parse(toJsonString(EditChainRequestSchema, editChain))).toEqual(JSON.parse(chainJson));
        const edit = await clients.editClient.requestEdit({request: {case: "editChain", value: editChain}});
        expect(edit.response.case).toBe("editChain");
        if (edit.response.case !== "editChain") throw new Error("Expected an edit chain response");
        expect(edit.response.value.edits[0].response).toMatchObject({
            case: "setAttributeResponse", value: {state: EditState.SUCCESS}
        });

        const visualization = await clients.visualizationClient.getVisualization({
            options: {filterNodes: [1, 300], highlightNodes: [42]}
        });
        expect(visualization.nodes).toMatchObject([{nodeId: 42, nodeType: "Person"}]);
        await connector.terminate();
        expect(connector.clients).not.toBe(clients);

        const requests = received.map(({path, contentType, body}) => {
            expect(contentType).toContain("application/grpc");
            expect(body[0]).toBe(0);
            expect(body.readUInt32BE(1)).toBe(body.length - 5);
            return [path, body.subarray(5).toString("hex")];
        });
        expect(requests).toEqual([
            [service + "ModelServerManagement/ExportModel", "0a060a047465737412050a036f75741801"],
            [service + "ModelServerPattern/ListPatterns", ""],
            [service + "ModelServerConstraints/GetConstraints", ""],
            [service + "ModelServerEdits/RequestEdit", "12130a112a0f0a02082a12046e616d651a03616263"],
            [service + "ModelServerVisualization/GetVisualization", "0a080a0301ac0212012a"],
            [service + "ModelServerManagement/TerminateServer", ""]
        ]);
    });

    test("retains explicit empty wrapper values in export requests", () => {
        const request = create(ExportModelRequestSchema, {exportName: "", exportPath: ""});
        const bytes = toBinary(ExportModelRequestSchema, request);
        expect(Buffer.from(bytes).toString("hex")).toBe("0a001200");
        const decoded = fromBinary(ExportModelRequestSchema, bytes);
        expect(decoded.exportName).toBe("");
        expect(decoded.exportPath).toBe("");
        expect(fromBinary(ExportModelRequestSchema, new Uint8Array()).exportName).toBeUndefined();
    });

    test("preserves the connection error needed by the evaluation panel", async () => {
        const unusedServer = createServer();
        await new Promise<void>(resolve => unusedServer.listen(0, "127.0.0.1", resolve));
        const port = (unusedServer.address() as AddressInfo).port;
        await new Promise<void>((resolve, reject) => unusedServer.close(error => error ? reject(error) : resolve()));
        const previousUrl = endpoint.url;
        endpoint.url = `http://127.0.0.1:${port}`;
        try {
            const connector = new ModelServerConnector(createLogger());
            const error = await connector.clients.constraintClient.getConstraints({}).then(
                () => { throw new Error("Expected a connection failure"); },
                (reason: unknown) => reason
            );
            expect(JSON.parse(JSON.stringify(error))).toMatchObject({cause: {code: "ECONNREFUSED"}});
        } finally {
            endpoint.url = previousUrl;
        }
    });
});
