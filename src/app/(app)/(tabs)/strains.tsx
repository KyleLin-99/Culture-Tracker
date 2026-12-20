import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useCanWrite, useMembership } from '@/auth/AuthProvider';
import { createStrain, listStrains } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import { Button, Card, ErrorText, Field, Muted, Screen, SectionTitle, useStyles } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { family, font, space } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';

export default function Strains() {
  const s = useStyles();
  const { c } = useTheme();
  const { account_id } = useMembership();
  const canWrite = useCanWrite();
  const strains = useData(listStrains);
  const [name, setName] = useState('');
  const [species, setSpecies] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!name.trim()) return setError('Enter a strain name.');
    setBusy(true);
    setError(null);
    try {
      const created = await createStrain(account_id, name, species);
      setName('');
      setSpecies('');
      router.push({ pathname: '/strains/[id]', params: { id: created.id } });
    } catch (e) {
      const msg = errorMessage(e);
      setError(msg.includes('strains_name_uq') ? 'You already have a strain with that name.' : msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ErrorText onRetry={() => void strains.reload()}>{strains.error}</ErrorText>
      {strains.loading && !strains.data && <Muted>Loading…</Muted>}
      {strains.data?.length === 0 && <Muted>No strains yet. Add your first one below.</Muted>}
      <View style={{ gap: space.sm }}>
        {strains.data?.map((st) => (
          <Card
            key={st.id}
            onPress={() => router.push({ pathname: '/strains/[id]', params: { id: st.id } })}
            accessibilityLabel={st.species ? `${st.name}, ${st.species}` : st.name}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 }}
          >
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="strains" color={c.link} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.heading}>{st.name}</Text>
              {st.species ? (
                <Text style={{ color: c.muted, fontSize: font.small, fontFamily: family.body, fontStyle: 'italic' }}>{st.species}</Text>
              ) : null}
            </View>
            <Icon name="chevron" size={18} color={c.muted} />
          </Card>
        ))}
      </View>

      {canWrite && (
        <>
          <SectionTitle>New strain</SectionTitle>
          <Card style={{ gap: space.lg }}>
            <Field label="Strain name" value={name} onChangeText={setName} placeholder="Blue Oyster" />
            <Field label="Species (optional)" value={species} onChangeText={setSpecies} placeholder="Pleurotus ostreatus" />
            <ErrorText>{error}</ErrorText>
            <Button title="Add strain" icon="plus" onPress={add} busy={busy} />
          </Card>
        </>
      )}
    </Screen>
  );
}
