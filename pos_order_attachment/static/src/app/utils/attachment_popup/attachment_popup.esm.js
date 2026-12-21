/*
    Copyright 2023 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl)
*/
import {Component, onWillStart, proxy, t, useProps} from "@odoo/owl";
import {useBus, useService} from "@web/core/utils/hooks";
import {Dialog} from "@web/core/dialog/dialog";
import {FileModel} from "@web/core/file_viewer/file_model";
import {FileUploader} from "@web/views/fields/file_handler";
import {PosOrder} from "@point_of_sale/app/models/pos_order";

import {_t} from "@web/core/l10n/translation";
import {ask} from "@point_of_sale/app/utils/make_awaitable_dialog";
import {url} from "@web/core/utils/urls";
import {useFileViewer} from "@web/core/file_viewer/file_viewer_hook";
import {usePos} from "@point_of_sale/app/hooks/pos_hook";
import {useSubEnv} from "@web/owl2/utils";

export class Attachment extends Component {
    static template = "pos_order_attachment.Attachment";
    props = useProps({
        attachment: t.object(),
        imagesHeight: t.number().optional(),
    });
    setup() {
        super.setup(...arguments);
        this.orm = useService("orm");
        this.uploadService = useService("file_upload");
        this.ui = useService("ui");
        this.imagesWidth = 1920;
        this.dialog = useService("dialog");
    }
    fileView() {
        this.env.fileView(this.props.attachment);
    }
    getImageUrl() {
        if (this.props.attachment.uploading && this.props.attachment.tmpUrl) {
            return this.props.attachment.tmpUrl;
        }
        return url(this.props.attachment.urlRoute, {
            ...this.props.attachment.urlQueryParams,
            width: this.imagesWidth,
            height: this.props.imagesHeight,
        });
    }
    canDownload() {
        return !this.props.attachment.uploading;
    }
    onClickDownload() {
        const downloadLink = document.createElement("a");
        downloadLink.setAttribute("href", this.props.attachment.downloadUrl);
        // Adding 'download' attribute into a link prevents open a new
        // tab or change the current location of the window. This avoids
        // interrupting the activity in the page such as rtc call.
        downloadLink.setAttribute("download", "");
        downloadLink.click();
    }
    async onClickUnlink() {
        const confirmed = await ask(this.dialog, {
            title: _t("Delete attachment?"),
            body: _t(
                "This operation will permanently delete the attachment. You will lose all the data. This operation cannot be undone."
            ),
        });
        if (confirmed) {
            await this.env.services.orm.call("ir.attachment", "unlink", [
                [this.props.attachment.id],
            ]);
            this.env.services.file_upload.bus.trigger("FILE_UPLOAD_LOADED", {});
        }
    }
}
function dataUrlToBlob(data, type) {
    const binData = window.atob(data);
    const uiArr = new Uint8Array(binData.length);
    uiArr.forEach((_, index) => (uiArr[index] = binData.charCodeAt(index)));
    return new Blob([uiArr], {type});
}

export class AttachmentPopup extends Component {
    static template = "pos_order_attachment.AttachmentPopup";
    static components = {Attachment, FileUploader, Dialog};
    props = useProps({
        order: t.or([t.instanceOf(PosOrder), t.literal(null)]).optional(),
        title: t.string().optional(),
        getPayload: t.function().optional(),
        close: t.function().optional(),
    });
    setup() {
        super.setup();
        this.pos = usePos();
        this.orm = useService("orm");
        this.state = proxy({attachments: []});
        this.uploadService = useService("file_upload");
        this.fileViewer = useFileViewer();
        useBus(this.uploadService.bus, "FILE_UPLOAD_LOADED", () => {
            this.onWillStart();
        });
        useSubEnv({fileView: this.fileView.bind(this)});
        // The Dialog closes itself on Escape, on the cross and on the back
        // button without ever calling our footer handler; `dialogData.dismiss`
        // is the only hook run on those paths.
        this.env.dialogData.dismiss = () => this.refreshAttachmentCount();
        onWillStart(this.onWillStart);
    }
    async fileView(attachment) {
        await this.fileViewer.open(
            this.state.attachments.find((att) => {
                return att.id === attachment.id;
            }),
            this.state.attachments
        );
    }

    async onWillStart() {
        const ormAttachments = await this.orm.call("pos.order", "pos_attachments", [
            [this.props.order.id],
        ]);
        const attachments = [];
        for (const attachmentId in ormAttachments) {
            var attachment = new FileModel();
            attachment.filename = ormAttachments[attachmentId].filename;
            for (const field in ormAttachments[attachmentId]) {
                attachment[field] = ormAttachments[attachmentId][field];
            }
            attachments.push(attachment);
        }
        this.state.attachments = attachments;
    }
    async onFileUploaded({data, name, type}) {
        const file = new File([dataUrlToBlob(data, type)], name, {type});
        return this.uploadService.upload("/web/binary/upload_attachment", [file], {
            buildFormData: (formData) => {
                formData.append("model", "pos.order");
                formData.append("id", this.props.order.id);
            },
        });
    }

    async refreshAttachmentCount() {
        // 17.0 invalidated the TicketScreen synced-orders cache and re-exported
        // the order. In 20.0 the order lives in the relational store: re-reading
        // it refreshes `message_attachment_count` in place.
        await this.pos.data.read("pos.order", [this.props.order.id], [
            "message_attachment_count",
        ]);
    }

    async cancel() {
        await this.refreshAttachmentCount();
        this.props.close();
    }
}
