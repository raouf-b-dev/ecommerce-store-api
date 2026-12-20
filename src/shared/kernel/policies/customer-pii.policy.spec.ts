import {
  CustomerPiiPolicy,
  type CustomerDataViewer,
} from './customer-pii.policy';

const user = (userId: number, permissions: string[]): CustomerDataViewer => ({
  kind: 'user',
  userId,
  permissions: new Set(permissions),
});
const SYSTEM_VIEWER: CustomerDataViewer = {
  kind: 'system',
  userId: 0,
  permissions: new Set(),
};

describe('CustomerPiiPolicy', () => {
  const admin = user(1, ['view_all_orders', 'view_customer_pii']);
  const viewer = user(3, ['access_admin', 'view_all_orders']);
  const customer = user(2, ['view_own_orders']);
  const record = {
    id: 10,
    userId: 2,
    userName: 'Jane Doe',
    userEmail: 'jane@example.com',
    shippingAddress: 'Jane Doe, 1 Main St, +1 555 0100',
    totalAmount: 42,
  };

  it('returns the record unchanged with view_customer_pii', () => {
    expect(CustomerPiiPolicy.present(record, admin)).toBe(record);
  });

  it('returns the record unchanged for the system caller', () => {
    expect(CustomerPiiPolicy.present(record, SYSTEM_VIEWER)).toBe(record);
  });

  it('returns the record unchanged for the customer who owns it', () => {
    expect(CustomerPiiPolicy.present(record, customer)).toBe(record);
  });

  it('masks name, email, and address without view_customer_pii', () => {
    expect(CustomerPiiPolicy.present(record, viewer)).toEqual({
      id: 10,
      userId: 2,
      userName: 'Customer #2',
      userEmail: 'j***@***.com',
      shippingAddress: null,
      totalAmount: 42,
    });
  });

  it('masks another customer record for a customer', () => {
    expect(
      CustomerPiiPolicy.present({ ...record, userId: 9 }, customer).userEmail,
    ).toBe('j***@***.com');
  });

  it('does not add a shippingAddress key to records without one', () => {
    const { shippingAddress: _omit, ...listItem } = record;
    expect(CustomerPiiPolicy.present(listItem, viewer)).not.toHaveProperty(
      'shippingAddress',
    );
  });

  it('keeps a null email null', () => {
    expect(CustomerPiiPolicy.maskEmail(null)).toBeNull();
  });
});
