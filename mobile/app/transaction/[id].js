// One transaction. Task 8 of Phase 6a turns this into the full Edit screen.
import { Heading } from '../../src/components/AppText';
import { Screen } from '../../src/components/Screen';

export default function TransactionScreen() {
  return (
    <Screen back backTo="/history">
      <Heading>Transaction</Heading>
    </Screen>
  );
}
