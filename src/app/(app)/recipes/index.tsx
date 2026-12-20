import { router } from 'expo-router';
import { View } from 'react-native';

import { useCanWrite } from '@/auth/AuthProvider';
import { formatVolume, KIND_LABEL, recipeLabel } from '@/domain/recipes';
import { listRecipes } from '@/lib/api';
import { useData } from '@/lib/useData';
import { Button, ErrorText, LinkRow, Menu, Muted, Screen, SectionTitle } from '@/ui/components';
import { space } from '@/ui/theme';

// Saved recipes. Pick one when logging a media batch so the batch records the
// exact version and the contamination trace can compare recipes.
export default function Recipes() {
  const canWrite = useCanWrite();
  const recipes = useData(() => listRecipes());

  return (
    <Screen>
      {canWrite && <Button title="New recipe" icon="plus" onPress={() => router.push('/recipes/edit')} />}
      <View style={{ gap: space.sm }}>
        <SectionTitle>Saved recipes</SectionTitle>
        <ErrorText onRetry={() => void recipes.reload()}>{recipes.error}</ErrorText>
        {recipes.loading && !recipes.data && <Muted>Loading…</Muted>}
        {recipes.data?.length === 0 && (
          <Muted>No recipes yet. Save your agar and liquid-culture recipes once, then pick them when you log a batch.</Muted>
        )}
        {!!recipes.data?.length && (
          <Menu>
            {recipes.data.map((r) => (
              <LinkRow
                key={r.family_id}
                icon="recipe"
                title={recipeLabel(r)}
                subtitle={`${KIND_LABEL[r.kind]} · ${formatVolume(r.volume_ml)} · ${r.ingredients.length} ingredient${
                  r.ingredients.length === 1 ? '' : 's'
                }`}
                onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: r.family_id } })}
              />
            ))}
          </Menu>
        )}
      </View>
    </Screen>
  );
}
