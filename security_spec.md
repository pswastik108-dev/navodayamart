# NAVODAYA MART Security Specification

## Data Invariants
1. **Owner Privilege Isolation**: Only the verified owner account (`pswastik108@gmail.com` with `email_verified == true`) can assume owner/admin privileges. Public registration only allows `customer` or `seller`.
2. **Financial Privacy**: `buyingPrice` and `estimatedProfit` are stored in `/products/{productId}/privateFinancials/{docId}` and cannot be read by visitors or customers.
3. **PII Isolation**: User profiles (`/users/{uid}`) and saved addresses (`/users/{uid}/addresses/{addressId}`) are readable only by the owning user or the verified owner.
4. **Payment Integrity**: Customer-created orders cannot self-mark `UPI` or `COD` payments as `paid` directly unless verified server-side or approved by the owner.
5. **Order Isolation**: Orders are readable only by the ordering customer, sellers whose IDs appear in `sellerIds`, or the verified owner.
6. **Seller Product Ownership**: Sellers can only create/update/delete products where `sellerId == request.auth.uid`. Approval status transitions (`approved`, `rejected`) are reserved for the owner.
7. **Help Desk Scoping**: Conversations and messages are accessible only to the conversation's `customerId`, `sellerId`, or the verified owner.
8. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps on validated documents must match `request.time`.

## Dirty Dozen Adversarial Payloads
1. **Role Escalation**: User creates `/users/{uid}` with `role: "owner"`. Expected: `PERMISSION_DENIED`.
2. **Spoofed Email Unverified**: Auth token has `email: "pswastik108@gmail.com"` with `email_verified: false`. Expected: `PERMISSION_DENIED`.
3. **Reading Other Customer Profile**: Customer A reads `/users/{customerB}`. Expected: `PERMISSION_DENIED`.
4. **Reading Private Buying Price**: Customer reads `/products/{id}/privateFinancials/cost`. Expected: `PERMISSION_DENIED`.
5. **Self-Approving Seller Product**: Seller creates `/products/{id}` with `approvalStatus: "approved"`. Expected: `PERMISSION_DENIED`.
6. **Cross-Seller Mutation**: Seller A updates Seller B's product. Expected: `PERMISSION_DENIED`.
7. **Fake UPI Paid Status**: Customer creates `/orders/{id}` with `paymentMethod: "UPI"` and `paymentStatus: "paid"`. Expected: `PERMISSION_DENIED`.
8. **Shadow Field Injection**: User updates `/users/{uid}` injecting `{ isAdmin: true }`. Expected: `PERMISSION_DENIED`.
9. **ID Poisoning**: Write to `/products/a...2000chars`. Expected: `PERMISSION_DENIED`.
10. **Blanket Order List Scrape**: Unauthenticated or unrelated user lists `/orders`. Expected: `PERMISSION_DENIED`.
11. **Terminal Order Tampering**: Customer modifies `orderStatus` after status is `"Delivered"`. Expected: `PERMISSION_DENIED`.
12. **Reading Other User Messages**: Customer C reads `/conversations/{convAB}/messages/{msgId}`. Expected: `PERMISSION_DENIED`.
