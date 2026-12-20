import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { labelDate, MEDIUM_LABEL, STATUS_LABEL } from '@/domain/cultureCode';
import type { ItemStatus, Medium } from '@/domain/types';

import { Card, StatusPill, useStyles } from './components';
import { Icon } from './Icon';
import { space } from './theme';
import { useTheme } from './ThemeProvider';

type Props = {
  id: string;
  code: string;
  strainName?: string | null;
  medium: Medium;
  status: ItemStatus;
  madeOn: string;
  initials: string;
};

/** One culture as it would read on its label: strain · date · initials · code. */
export function ItemRow({ id, code, strainName, medium, status, madeOn, initials }: Props) {
  const s = useStyles();
  const { c } = useTheme();
  const details = [strainName, MEDIUM_LABEL[medium], labelDate(madeOn), initials].filter(Boolean).join(' · ');
  return (
    <Card
      onPress={() => router.push({ pathname: '/items/[id]', params: { id } })}
      accessibilityLabel={`${code}, ${details}${status !== 'active' ? `, ${STATUS_LABEL[status]}` : ''}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingVertical: space.md }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          <Text style={s.codeSmall}>{code}</Text>
          {status !== 'active' && <StatusPill status={status} label={STATUS_LABEL[status]} />}
        </View>
        <Text style={s.muted} numberOfLines={1}>
          {details}
        </Text>
      </View>
      <Icon name="chevron" size={18} color={c.muted} />
    </Card>
  );
}
