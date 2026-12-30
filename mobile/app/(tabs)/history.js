import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '../../src/components/Button';
import { Placeholder } from '../../src/components/Placeholder';

// The mockup's empty History. The list itself arrives with transactions in Phase 6.
export default function History() {
  return (
    <Placeholder title="History" icon="history" heading="Nothing here yet" body="Expenses, income and transfers will appear here.">
      <View style={{ alignSelf: 'stretch' }}>
        <Button label="Add expense" onPress={() => router.navigate('/add')} />
      </View>
    </Placeholder>
  );
}
