import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useState } from 'react';

import { AppText, Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { List } from '../src/components/ListRow';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { useFieldChain } from '../src/components/useFieldChain';
import { TextField } from '../src/components/TextField';
import { authApi } from '../src/api/auth';
import { session } from '../src/auth/session';
import { TIME_ZONES } from '../src/auth/timeZones';
import { useForm } from '../src/auth/useForm';
import { useSession } from '../src/auth/useSession';
import { useTheme } from '../src/theme/useTheme';

function ZoneOption({ zone, selected, onPress }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={zone.label} accessibilityState={{ checked: selected }}
      onPress={onPress} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: theme.space.md }}>
      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: theme.colors.text,
        alignItems: 'center', justifyContent: 'center' }}>
        {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.text }} /> : null}
      </View>
      <AppText style={{ flex: 1 }}>{zone.label}</AppText>
    </Pressable>
  );
}

export default function EditProfile() {
  const { user } = useSession();
  const form = useForm({ name: user?.name ?? '' });
  const [timeZone, setTimeZone] = useState(user?.timeZone ?? 'Asia/Kolkata');
  // A zone set elsewhere (such as on the web later) still shows, at the top.
  const zones = TIME_ZONES.some((z) => z.id === timeZone) ? TIME_ZONES : [{ id: timeZone, label: timeZone }, ...TIME_ZONES];

  const save = () =>
    form.submit(async ({ name }) => {
      session.setUser(await authApi.updateProfile({ name: name.trim(), timeZone }));
      router.back();
    });

  const chain = useFieldChain(1);
  return (
    <Screen back backTo="/settings">
      <Heading>Edit profile</Heading>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Name" value={form.values.name} onChangeText={form.set('name')} error={form.errors.name}
        autoComplete="name" maxLength={60} />
      <View>
        <AppText variant="strong" accessibilityRole="header">Time zone</AppText>
        <AppText variant="small" color="textMuted">Decides when your day and month begin and end.</AppText>
      </View>
      <List>
        {zones.map((zone) => (
          <ZoneOption key={zone.id} zone={zone} selected={zone.id === timeZone} onPress={() => setTimeZone(zone.id)} />
        ))}
      </List>
      <Bottom>
        <Button label={form.busy ? 'Saving…' : 'Save'} onPress={save} busy={form.busy} />
      </Bottom>
    </Screen>
  );
}
