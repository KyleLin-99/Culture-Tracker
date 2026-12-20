import { Text } from 'react-native';

import { formatVersion, getVersionInfo } from '@/lib/version';
import { Card, Muted, Screen, SectionTitle, useStyles } from '@/ui/components';

/** Which version is running, so a tester can say exactly what they have. */
export default function About() {
  const s = useStyles();
  const info = getVersionInfo();
  return (
    <Screen>
      <SectionTitle>About Culture Tracker</SectionTitle>
      <Card>
        <Text style={s.eyebrow}>Version</Text>
        <Text style={s.codeSmall} testID="app-version" selectable>
          {formatVersion(info)}
        </Text>
        <Muted>{info.isUpdate ? 'Running an over-the-air update.' : 'Running the version installed from the store.'}</Muted>
      </Card>
      <Muted>Track every culture, from spore to fruit.</Muted>
    </Screen>
  );
}
