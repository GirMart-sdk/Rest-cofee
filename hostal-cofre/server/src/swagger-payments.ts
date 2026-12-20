/**
 * @swagger
 * /api/payments/create-transaction:
 *   post:
 *     tags: [Payments]
 *     summary: Prepare a hosted Wompi checkout
 *     description: Uses the stored order total. Requires the owner/admin Bearer token or the guest X-Order-Token. Returns payment_link and a stable pending reference; card data is collected by Wompi.
 *     parameters:
 *       - in: header
 *         name: X-Order-Token
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [orderId]
 *             properties:
 *               orderId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Hosted checkout URL or alreadyPaid confirmation
 *       403:
 *         description: Order access denied
 *       503:
 *         description: Online payments are not configured
 * /api/payments/orders/{orderId}:
 *   get:
 *     tags: [Payments]
 *     summary: Read the confirmed payment state of an accessible order
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *       - in: header
 *         name: X-Order-Token
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Order ID, receipt, total and payment status only
 * /api/payments/webhook:
 *   post:
 *     tags: [Payments]
 *     security: []
 *     summary: Receive a signed Wompi event
 *     description: Verifies the provider signature and environment, fetches the authoritative transaction and processes it atomically and idempotently. Provider/database failures return 5xx for retry. Amount mismatches and duplicate payments are retained for reconciliation.
 *     responses:
 *       200:
 *         description: Event processed or already processed
 *       401:
 *         description: Invalid provider signature
 *       503:
 *         description: Provider or configuration unavailable
 */
