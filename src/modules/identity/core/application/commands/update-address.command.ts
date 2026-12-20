import { CallerContext } from '../../../../../shared/application/caller/caller-context';
import { AddressType } from '../../../../../shared/kernel/value-objects/address-type';

export interface UpdateAddressCommand {
  addressId: number;
  userId: number;
  street?: string;
  street2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  type?: AddressType;
  isDefault?: boolean;
  deliveryInstructions?: string;
  callerContext: CallerContext;
}
