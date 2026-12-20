import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { batchSummary } from '@/domain/media';
import { recipeLabel, scaleIngredients } from '@/domain/recipes';
import { getBatch, itemsOnBatches, recipeVersions } from '@/lib/api';
import { useData } from '@/lib/useData';
import { Card, ErrorText, LinkText, Loading, Muted, Screen, SectionTitle, useStyles } from '@/ui/components';
import { IngredientCard } from '@/ui/Ingredients';
import { SourcePlates } from '@/ui/SourcePlates';
import { space } from '@/ui/theme';

// One media batch: what was mixed, where it was sterilized, every culture made
// on it, and whether those contaminate more than the rest of the lab.
export default function BatchDetail() {
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const batch = useData(() => getBatch(id), id);
  const items = useData(() => itemsOnBatches([id]), id);
  const familyId = batch.data?.recipes?.family_id ?? '';
  const versions = useData(() => (familyId ? recipeVersions(familyId) : Promise.resolve([])), familyId);
  const recipe = versions.data?.find((r) => r.id === batch.data?.recipe_id) ?? null;
  const b = batch.data;

  if (batch.loading && !b) return <Loading />;

  return (
    <Screen>
      <Stack.Screen options={{ title: b?.code ?? 'Batch' }} />
      <LinkText title="‹ Batches and runs" onPress={() => router.dismissTo('/batches')} />
      <ErrorText onRetry={() => void batch.reload()}>{batch.error}</ErrorText>
      <ErrorText onRetry={() => void items.reload()}>{items.error}</ErrorText>
      {b && (
        <>
          <Card style={{ gap: space.sm }}>
            <Text style={s.eyebrow}>Media batch</Text>
            <Text style={s.code}>{b.code}</Text>
            <Muted>{batchSummary(b, { withRun: false })}</Muted>
            {b.notes ? <Text style={s.body}>{b.notes}</Text> : null}
          </Card>

          <View style={{ gap: space.xs }}>
            <SectionTitle>Sterilized in</SectionTitle>
            {b.sterilization_run_id ? (
              <LinkText
                title={b.sterilization_runs?.code ?? 'Run'}
                onPress={() => router.push({ pathname: '/run/[id]', params: { id: b.sterilization_run_id! } })}
              />
            ) : (
              <Muted>Not recorded.</Muted>
            )}
          </View>

          {b.recipes && (
            <View style={{ gap: space.sm }}>
              <SectionTitle>Recipe</SectionTitle>
              {familyId ? (
                <LinkText
                  title={recipeLabel(b.recipes)}
                  onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: familyId } })}
                />
              ) : (
                <Muted>{recipeLabel(b.recipes)}</Muted>
              )}
              <ErrorText onRetry={() => void versions.reload()}>{versions.error}</ErrorText>
              {recipe && (
                <IngredientCard
                  ingredients={scaleIngredients(recipe.ingredients, recipe.volume_ml, b.volume_ml ?? recipe.volume_ml)}
                  volumeMl={b.volume_ml ?? recipe.volume_ml}
                />
              )}
            </View>
          )}

          <SourcePlates madeOn={b.made_on} items={items.data} pick={(r) => r.batch_id === id} />
        </>
      )}
    </Screen>
  );
}
