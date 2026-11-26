/*
    Copyright 2023 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/

import {AlertDialog} from "@web/core/confirmation_dialog/confirmation_dialog";
import OrderPaymentValidation from "@point_of_sale/app/utils/order_payment_validation";
import {PaymentScreen} from "@point_of_sale/app/screens/payment_screen/payment_screen";
import {PaymentScreenStatus} from "@point_of_sale/app/screens/payment_screen/payment_status/payment_status";
import {PosStore} from "@point_of_sale/app/services/pos_store";
import {_t} from "@web/core/l10n/translation";
import {patch} from "@web/core/utils/patch";
import {proxy} from "@odoo/owl";
import {serializeDateTime} from "@web/core/l10n/dates";

// In 17.0 the selection lived in the PaymentScreen component state and was
// handed to the status component and to `_finalizeValidation` as a prop. In
// 20.0 the validation runs in `OrderPaymentValidation`, outside any component,
// so the selection has to live on the store.
patch(PosStore.prototype, {
    get selectedExtraOrders() {
        if (!this._selectedExtraOrders) {
            this._selectedExtraOrders = proxy({orders: {}});
        }
        return this._selectedExtraOrders;
    },
    // In 17.0 the chained printing ended by itself because `orderDone()` pulled
    // the order out of `pos.orders`. In 20.0 it leaves the registry untouched,
    // so this is where the multi-order selection has to be dropped.
    orderDone() {
        this.selectedExtraOrders.orders = {};
        return super.orderDone(...arguments);
    },
});

patch(PaymentScreenStatus.prototype, {
    get extraOrders() {
        return Object.values(this.pos.selectedExtraOrders.orders);
    },
    // 20.0 collapsed `totalDueText` / `remainingText` into the single
    // `amountText` getter driven by `order.remainingDueAmount`.
    get amountText() {
        let amount = this.order.remainingDueAmount;
        for (const order of this.extraOrders) {
            amount += order.remainingDueAmount;
        }
        return this.pos.formatCurrency(amount, this.order.orderCurrency.id);
    },
    get changeText() {
        var change = this.props.order.change;
        for (const order of this.extraOrders) {
            change = change + order.change;
        }
        return this.pos.formatCurrency(change);
    },
});

patch(PaymentScreen.prototype, {
    setup() {
        super.setup(...arguments);
        // The 17.0 selection lived in the component state, so it started empty
        // on every mount; the store copy outlives the screen and must be reset.
        this.pos.selectedExtraOrders.orders = {};
    },
    get selectedExtraOrders() {
        return this.pos.selectedExtraOrders;
    },
    appendOrder(order) {
        var orders = this.selectedExtraOrders.orders;
        if (this.selectedExtraOrders.orders[order.uuid] === undefined) {
            orders[order.uuid] = order;
        } else {
            delete orders[order.uuid];
        }
        this.selectedExtraOrders.orders = {...orders};
    },
    async addNewPaymentLine(paymentMethod) {
        if (Object.keys(this.selectedExtraOrders.orders).length === 0) {
            return super.addNewPaymentLine(...arguments);
        }
        var due = this.currentOrder.remainingDue;
        for (const order of Object.values(this.selectedExtraOrders.orders)) {
            due += order.remainingDue;
        }
        const result = this.currentOrder.add_paymentline_amount(paymentMethod, due);
        if (result.status) {
            this.numberBuffer.reset();
            return true;
        }
        this.dialog.add(AlertDialog, {
            title: _t("Error"),
            body: _t("There is already an electronic payment in progress."),
        });
        return false;
    },
    get orders() {
        return this.pos
            .getOpenOrders()
            .filter((o) => o.canPay() && o.uuid !== this.currentOrder.uuid);
    },
});

patch(OrderPaymentValidation.prototype, {
    async finalizeValidation() {
        const result = await super.finalizeValidation(...arguments);
        for (const order_key in this.pos.selectedExtraOrders.orders) {
            const order = this.pos.selectedExtraOrders.orders[order_key];
            if (!order.finalized) {
                /*
                    This should only happen on offline mode
                */
                order.state = "paid";
                order.payment_order_id = this.order;
            }
        }
        return result;
    },
    async afterOrderValidation() {
        await super.afterOrderValidation(...arguments);
        for (const order_key in this.pos.selectedExtraOrders.orders) {
            /*
                We need to set all the selected extra orders as payed.
            */
            const order = this.pos.selectedExtraOrders.orders[order_key];
            order.state = "paid";
            order.date_order = serializeDateTime(luxon.DateTime.now());
            order.payment_order_id = this.order;
            this.pos.addPendingOrder([order.id]);
            var syncOrderResult = await this.pos.syncAllOrders({orders: [order]});
            if (
                syncOrderResult &&
                syncOrderResult.length > 0 &&
                order.waitForPushOrder()
            ) {
                // `postPushOrderResolve()` hardcodes `this.order`, the order
                // being validated: the hook has to be called directly so the
                // extra order is the one post-processed.
                await this.beforePostPushOrderResolve(
                    order,
                    syncOrderResult.map((res) => res.id)
                );
            }
            // `pos.db.remove_unpaid_order()` disappeared in 18.0: the pending
            // order registry is cleared by `syncAllOrders` itself.
        }
    },
});
