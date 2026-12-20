import { Text, View } from 'react-native';

import { formatVolume } from '@/domain/recipes';
import type { Ingredient } from '@/domain/types';

import { Card, useStyles } from './components';
import { family, space } from './theme';

/** Ingredient amounts for one batch size, to read while weighing. */
export function IngredientCard({ ingredients, volumeMl }: { ingredients: Ingredient[]; volumeMl: number }) {
  const s = useStyles();
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={s.eyebrow}>For {formatVolume(volumeMl)}</Text>
      <View style={{ gap: space.sm }}>
        {ingredients.map((i, n) => (
          <Text key={`${i.name}-${n}`} style={s.body} testID="ingredient">
            <Text style={{ fontFamily: family.bodyStrong }}>
              {i.amount} {i.unit}
            </Text>{' '}
            {i.name}
          </Text>
        ))}
      </View>
    </Card>
  );
}
