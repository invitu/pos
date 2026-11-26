/*
    Copyright 2024 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/
import {PosStore} from "@point_of_sale/app/services/pos_store";
import {patch} from "@web/core/utils/patch";

patch(PosStore.prototype, {
    async copy_on_new_order(currentOrder) {
        if (!currentOrder) {
            return;
        }
        // The order being duplicated has to reach the server before the copy is
        // opened, otherwise the other trusted sessions never see it. 17.0 did it
        // with `isOpenOrderShareable()` / `sendDraftToServer()`; their 20.0
        // equivalents are `config.isShareable` / `syncAllOrders()`.
        if (this.config.isShareable) {
            await this.syncAllOrders();
        }
        const newVals = {};
        for (const field of this.session._pos_order_copy_fields) {
            const value = currentOrder[field];
            // x2many values are records in 20.0: assigning them to the new
            // order would move them instead of copying them.
            if (field === "lines" || value === undefined || Array.isArray(value)) {
                continue;
            }
            newVals[field] = value;
        }
        // `date_order`, `sequence_number`, `access_token`, `ticket_code`,
        // `pos_reference` and the order name are all set by `createNewOrder` /
        // `setNextOrderRefs` in 20.0, the manual enforcement is gone.
        return this.addNewOrder(newVals);
    },
});
