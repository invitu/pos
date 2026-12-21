/*
    Copyright 2024 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/

import {AttachmentPopup} from "../../utils/attachment_popup/attachment_popup.esm";
import {FeedbackScreen} from "@point_of_sale/app/screens/feedback_screen/feedback_screen";
import {patch} from "@web/core/utils/patch";

// 20.0 replaced ReceiptScreen by FeedbackScreen, which already exposes
// `this.dialog`, so no `setup` patch is needed any more.
patch(FeedbackScreen.prototype, {
    showAttachments() {
        this.dialog.add(AttachmentPopup, {order: this.currentOrder});
    },
});
