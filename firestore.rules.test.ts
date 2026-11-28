// Adversarial security verification test cases for NAVODAYA MART Firestore Rules
// Covers all 12 Dirty Dozen payloads documented in security_spec.md

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Public Owner Role Escalation',
    collection: '/users/{uid}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Blocks creating a user profile with role="owner".',
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    collection: '/settings/platform',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Rejects admin email when email_verified is false.',
  },
  {
    id: 3,
    name: 'Cross-Customer PII Read',
    collection: '/users/{otherUid}',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Prevents Customer A from reading Customer B profile or addresses.',
  },
  {
    id: 4,
    name: 'Private Seller Financial Leak',
    collection: '/products/{productId}/privateFinancials/cost',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Blocks customers and visitors from reading buyingPrice and estimatedProfit.',
  },
  {
    id: 5,
    name: 'Seller Self-Approval Bypass',
    collection: '/products/{productId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Rejects seller creating a product with approvalStatus="approved".',
  },
  {
    id: 6,
    name: 'Cross-Seller Product Tampering',
    collection: '/products/{otherSellerProductId}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Blocks Seller A from updating Seller B product.',
  },
  {
    id: 7,
    name: 'Unverified UPI Payment Self-Confirmation',
    collection: '/orders/{orderId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Blocks customer from creating UPI order with paymentStatus="paid".',
  },
  {
    id: 8,
    name: 'Shadow Field Injection',
    collection: '/users/{uid}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Blocks adding arbitrary shadow keys like isAdmin=true.',
  },
  {
    id: 9,
    name: 'ID Poisoning Resource Exhaustion',
    collection: '/products/{longInvalidId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Rejects document IDs exceeding 128 chars or invalid regex characters.',
  },
  {
    id: 10,
    name: 'Blanket Order Scrape',
    collection: '/orders',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Blocks unauthenticated or unrelated users from listing orders.',
  },
  {
    id: 11,
    name: 'Terminal Order Status Mutation',
    collection: '/orders/{deliveredOrderId}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Prevents sellers/customers from mutating delivered orders.',
  },
  {
    id: 12,
    name: 'Unauthorized Help Desk Snooping',
    collection: '/conversations/{convId}/messages/{msgId}',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Blocks third-party users from reading private customer-seller conversations.',
  },
];
