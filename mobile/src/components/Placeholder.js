import { Heading } from './AppText';
import { EmptyState } from './EmptyState';
import { Screen } from './Screen';

/** A tab that isn't built yet: its title, then what will appear, in the kit's empty-state style. */
export function Placeholder({ title, icon, heading, body, children }) {
  return (
    <Screen edges={['top']}>
      <Heading>{title}</Heading>
      <EmptyState icon={icon} title={heading} text={body}>{children}</EmptyState>
    </Screen>
  );
}
