import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useCanWrite } from '@/auth/AuthProvider';
import { labelDate } from '@/domain/cultureCode';
import { formatVolume, KIND_LABEL, recipeLabel, scaleIngredients } from '@/domain/recipes';
import { archiveRecipe, recipeVersions } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import {
  Button,
  Card,
  ConfirmPanel,
  ErrorText,
  Field,
  LinkText,
  Loading,
  Muted,
  Screen,
  SectionTitle,
  useStyles,
} from '@/ui/components';
import { IngredientCard } from '@/ui/Ingredients';
import { space } from '@/ui/theme';
import { useTheme } from '@/ui/ThemeProvider';

export default function RecipeDetail() {
  const s = useStyles();
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const canWrite = useCanWrite();
  const versions = useData(() => recipeVersions(id), id);
  const [shownVersion, setShownVersion] = useState<number | null>(null);
  const [volume, setVolume] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const all = versions.data ?? [];
  const latest = all[0];
  const r = all.find((v) => v.version === shownVersion) ?? latest;
  if (!r) {
    if (versions.loading) return <Loading />;
    return (
      <Screen>
        <LinkText title="‹ All recipes" onPress={() => router.dismissTo('/recipes')} />
        <ErrorText onRetry={() => void versions.reload()}>{versions.error}</ErrorText>
        {!versions.error && <Muted>Recipe not found.</Muted>}
      </Screen>
    );
  }
  const archived = !!latest.deleted_at;
  const target = Number(volume.replace(',', '.'));
  const scaled = volume.trim() && target > 0;

  async function archive() {
    setBusy(true);
    setError(null);
    try {
      await archiveRecipe(id);
      router.dismissTo('/recipes');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: latest.name }} />
      <LinkText title="‹ All recipes" onPress={() => router.dismissTo('/recipes')} />
      <Card style={{ gap: space.sm }}>
        <Text style={s.eyebrow}>Recipe</Text>
        <Text style={s.title}>{recipeLabel(r)}</Text>
        <Muted>
          {KIND_LABEL[r.kind]} · {formatVolume(r.volume_ml)} · saved {labelDate(r.created_at.slice(0, 10))}
          {r.version !== latest.version ? ' · older version' : ''}
          {archived ? ' · archived' : ''}
        </Muted>
      </Card>

      <View style={{ gap: space.sm }}>
        <SectionTitle>Ingredients</SectionTitle>
        <Field
          label="Batch size (ml)"
          value={volume}
          onChangeText={setVolume}
          keyboardType="numeric"
          placeholder={String(r.volume_ml)}
        />
        <IngredientCard
          ingredients={scaled ? scaleIngredients(r.ingredients, r.volume_ml, target) : r.ingredients}
          volumeMl={scaled ? target : r.volume_ml}
        />
      </View>

      {r.steps ? (
        <View style={{ gap: space.sm }}>
          <SectionTitle>Steps</SectionTitle>
          <Card>
            <Text style={s.body}>{r.steps}</Text>
          </Card>
        </View>
      ) : null}

      <ErrorText>{error}</ErrorText>
      {!archived && canWrite && (
        <View style={{ gap: space.sm }}>
          <Button
            title={`Edit (saves as v${latest.version + 1})`}
            icon="note"
            onPress={() => router.push({ pathname: '/recipes/edit', params: { familyId: id } })}
          />
          {confirmArchive ? (
            <Card>
              <ConfirmPanel
                message={`Archive ${latest.name}? It won’t be offered for new batches. Batches already made keep it.`}
                confirmLabel="Archive recipe"
                busy={busy}
                onConfirm={archive}
                onCancel={() => setConfirmArchive(false)}
              />
            </Card>
          ) : (
            <Button title="Archive" variant="secondary" onPress={() => setConfirmArchive(true)} />
          )}
        </View>
      )}

      {all.length > 1 && (
        <View style={{ gap: space.sm }}>
          <SectionTitle>Versions</SectionTitle>
          {all.map((v) => {
            const showing = v.version === r.version;
            return (
              <Card
                key={v.id}
                onPress={() => setShownVersion(v.version)}
                accessibilityLabel={`Show ${recipeLabel(v)}${showing ? ', showing' : ''}`}
                style={showing ? { borderColor: c.primaryEdge } : undefined}
              >
                <Text style={showing ? s.bodyStrong : s.body}>
                  {recipeLabel(v)}
                  {showing ? ' (showing)' : ''}
                </Text>
                <Muted>
                  {formatVolume(v.volume_ml)} · saved {labelDate(v.created_at.slice(0, 10))}
                </Muted>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
