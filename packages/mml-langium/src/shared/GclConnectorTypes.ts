export type GclSerializerRequest = {
    readonly uri: string;
}

export type GclSerializerResponse = {
    readonly success: boolean;
    readonly data: string;
    readonly filename: string;
    readonly parentDirPath: string;
}