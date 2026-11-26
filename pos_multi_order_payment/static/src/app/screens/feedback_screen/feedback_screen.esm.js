/*
    Copyright 2023 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/

import {FeedbackScreen} from "@point_of_sale/app/screens/feedback_screen/feedback_screen";
import {patch} from "@web/core/utils/patch";

// 20.0 replaced ReceiptScreen by FeedbackScreen. `isResumeVisible()` has no
// counterpart: the "Continue" button is hidden from the template instead.
patch(FeedbackScreen.prototype, {
    get printOtherOrders() {
        return this.otherFinalizedOrders.length > 0;
    },
    // 20.0 keeps every finalized order in `models["pos.order"]` for the whole
    // session because `orderDone()` no longer removes it, so the registry cannot
    // tell which orders are still waiting to be printed: only the extra orders
    // paid together with the current one belong to this multi-order flow.
    get otherFinalizedOrders() {
        return Object.values(this.pos.selectedExtraOrders.orders).filter(
            (order) => order.finalized && order.uuid !== this.currentOrder.uuid
        );
    },
    printNextOrder() {
        const nextOrder = this.otherFinalizedOrders[0];
        this.pos.removeOrder(this.currentOrder);
        this.pos.setOrder(nextOrder);
        this.pos.navigate("FeedbackScreen", {orderUuid: nextOrder.uuid});
    },
});
