import {ExtensionTreeView} from "./view-utils.js";
import {ProjectResource, ProjectResourceType} from "./project-resource-item.js";
import vscode, {CancellationToken, DataTransfer, ProviderResult, TreeDragAndDropController, TreeItem} from "vscode";
import {URI} from "vscode-uri";
import {showUIMessage} from "../../shared/NotificationUtil.js";
import {MessageType} from "../../shared/MmlNotificationTypes.js";
import {PROJECT_RESOURCE_MIME, readProjectResourceTransfer} from "./project-resource-transfer.js";

export class ModelServerGeneratorSelectedResourcesView extends ExtensionTreeView<ProjectResource> {
    private selectedEcore: ProjectResource | undefined = undefined;
    private selectedXMI: ProjectResource | undefined = undefined;
    private selectedGC: ProjectResource | undefined = undefined;

    constructor() {
        super('model-server-selected-resources');
    }

    selectFile(selectedResource: ProjectResource): boolean {
        if (selectedResource.resourceType == ProjectResourceType.ECORE_RESOURCE) {
            if (this.selectedEcore == undefined) {
                this.selectedEcore = selectedResource;
                return true;
            }
        } else if (selectedResource.resourceType == ProjectResourceType.XMI_RESOURCE) {
            if (this.selectedXMI == undefined) {
                this.selectedXMI = selectedResource;
                return true;
            }
        } else if (selectedResource.resourceType == ProjectResourceType.GC_RESOURCE) {
            if (this.selectedGC == undefined) {
                this.selectedGC = selectedResource;
                return true;
            }
        }
        return false;
    }

    unselectResource(selectedResource: ProjectResource): boolean {
        if (selectedResource.resourceType == ProjectResourceType.ECORE_RESOURCE) {
            if (this.selectedEcore != undefined && this.selectedEcore.resourceUri == selectedResource.resourceUri) {
                this.selectedEcore = undefined;
                return true;
            }
        } else if (selectedResource.resourceType == ProjectResourceType.XMI_RESOURCE) {
            if (this.selectedXMI != undefined && this.selectedXMI.resourceUri == selectedResource.resourceUri) {
                this.selectedXMI = undefined;
                return true;
            }
        } else if (selectedResource.resourceType == ProjectResourceType.GC_RESOURCE) {
            if (this.selectedGC != undefined && this.selectedGC.resourceUri == selectedResource.resourceUri) {
                this.selectedGC = undefined;
                return true;
            }
        }
        return false;
    }

    unselectAllResources(): void {
        this.selectedEcore = undefined;
        this.selectedXMI = undefined;
        this.selectedGC = undefined;
    }

    getChildren(element?: ProjectResource): ProviderResult<ProjectResource[]> {
        if (element) {
            if (element.label == "Metamodel" && this.selectedEcore != undefined) {
                return Promise.resolve([new ProjectResource(this.selectedEcore.label, this.selectedEcore.resourceUri, this.selectedEcore.resourceType, vscode.TreeItemCollapsibleState.None)]);
            } else if (element.label == "Model" && this.selectedXMI != undefined) {
                return Promise.resolve([new ProjectResource(this.selectedXMI.label, this.selectedXMI.resourceUri, this.selectedXMI.resourceType, vscode.TreeItemCollapsibleState.None)]);
            } else if (element.label == "Constraints" && this.selectedGC != undefined) {
                return Promise.resolve([new ProjectResource(this.selectedGC.label, this.selectedGC.resourceUri, this.selectedGC.resourceType, vscode.TreeItemCollapsibleState.None)]);
            }
            return Promise.resolve([]);
        } else {
            return Promise.resolve([
                new ProjectResource("Metamodel", undefined, ProjectResourceType.DIRECTORY, vscode.TreeItemCollapsibleState.Expanded),
                new ProjectResource("Model", undefined, ProjectResourceType.DIRECTORY, vscode.TreeItemCollapsibleState.Expanded),
                new ProjectResource("Constraints", undefined, ProjectResourceType.DIRECTORY, vscode.TreeItemCollapsibleState.Expanded),
            ]);
        }
    }

    getTreeItem(element: ProjectResource): TreeItem | Thenable<TreeItem> {
        return element;
    }

    override getDragAndDropController(): vscode.TreeDragAndDropController<ProjectResource> | undefined {
        return new SelectedResourcesDragAndDropController(this);
    }

    get selectedResources(): { ecore: URI | undefined, xmi: URI | undefined, gc: URI | undefined } {
        return {
            ecore: this.selectedEcore?.resourceUri,
            xmi: this.selectedXMI?.resourceUri,
            gc: this.selectedGC?.resourceUri
        }
    }
}


class SelectedResourcesDragAndDropController implements TreeDragAndDropController<ProjectResource> {
    readonly dragMimeTypes: readonly string[];
    readonly dropMimeTypes: readonly string[];
    private readonly _view: ModelServerGeneratorSelectedResourcesView;

    constructor(view: ModelServerGeneratorSelectedResourcesView) {
        this.dragMimeTypes = [];
        this.dropMimeTypes = [PROJECT_RESOURCE_MIME];
        this._view = view;
    }

    async handleDrop(target: ProjectResource | undefined, dataTransfer: DataTransfer, token: CancellationToken): Promise<void> {
        let droppedResources;
        try {
            droppedResources = await readProjectResourceTransfer(dataTransfer);
        } catch (error) {
            console.error("Could not read dropped project resources:", error);
            showUIMessage(MessageType.ERROR, "Could not read dropped ProjectResource!");
            return;
        }
        if (droppedResources.length == 0) {
            return;
        } else if (droppedResources.length > 1) {
            showUIMessage(MessageType.ERROR, "You can only drop a single ProjectResource!");
        } else {
            const droppedResource = droppedResources[0];
            if (droppedResource.resourceType == ProjectResourceType.DIRECTORY) {
                showUIMessage(MessageType.ERROR, "You can not drop a directory!");
            } else if (!this._view.selectFile(new ProjectResource(
                droppedResource.label, droppedResource.resourceUri, droppedResource.resourceType,
                vscode.TreeItemCollapsibleState.None
            ))) {
                showUIMessage(MessageType.ERROR, "Could not select ProjectResource! Is there already a resource of this type selected?");
            } else {
                this._view.refresh();
            }
        }
    }
}
