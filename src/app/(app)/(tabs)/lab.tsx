import { router } from 'expo-router';

import { LinkRow, Menu, Muted, Screen, SectionTitle } from '@/ui/components';

// Lab: the bench work around the cultures themselves.
export default function Lab() {
  return (
    <Screen>
      <SectionTitle>Media and sterilization</SectionTitle>
      <Menu>
        <LinkRow icon="batch" title="Batches and runs" subtitle="Agar, grain and the runs that sterilized them" onPress={() => router.push('/batches')} />
        <LinkRow icon="recipe" title="Recipes" subtitle="What goes into each medium" onPress={() => router.push('/recipes')} />
      </Menu>

      <SectionTitle>Labels</SectionTitle>
      <Menu>
        <LinkRow icon="print" title="Print labels" subtitle="QR labels for plates, jars and bags" onPress={() => router.push('/labels')} />
      </Menu>

      <SectionTitle>Learn from your grows</SectionTitle>
      <Menu>
        <LinkRow icon="trace" title="Contamination trace" subtitle="What contaminated cultures had in common" onPress={() => router.push('/trace')} />
        <LinkRow icon="stats" title="Stats" subtitle="Contamination and colonization over time" onPress={() => router.push('/stats')} />
      </Menu>
      <Muted>Scan a label any time with the cap button below.</Muted>
    </Screen>
  );
}
