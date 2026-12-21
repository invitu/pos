/*
    Copyright 2024 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/
import {AttachmentPopup} from "../attachment_popup/attachment_popup.esm";
import {Component, t, useProps} from "@odoo/owl";
import {PosOrder} from "@point_of_sale/app/models/pos_order";
import {useService} from "@web/core/utils/hooks";

export class AttachmentsButton extends Component {
    static template = "pos_order_attachment.AttachmentsButton";
    props = useProps({
        order: t.or([t.instanceOf(PosOrder), t.literal(null)]).optional(),
    });
    setup() {
        this.dialog = useService("dialog");
    }

    get message_attachment_count() {
        return this.props.order ? this.props.order.message_attachment_count : 0;
    }

    async click() {
        await this.dialog.add(AttachmentPopup, {order: this.props.order});
    }
}
