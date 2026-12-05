import { CircleHelp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { navy, orange, radius } from '@/theme';
import { AppText } from './AppText';

interface FieldLabelProps {
  label: string;
  /** Ajuda contextual (SCRUM-115): explicação curta do termo técnico. */
  help?: string;
  color?: string;
}

/** Rótulo de campo com botão "?" que mostra/oculta a explicação. */
export function FieldLabel({ label, help, color = navy[700] }: FieldLabelProps) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <AppText variant="bodySmall" weight="medium" color={color}>
          {label}
        </AppText>
        {help && (
          <Pressable
            onPress={() => setOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={`Ajuda: ${label}`}
            accessibilityState={{ expanded: open }}
            hitSlop={10}
          >
            <CircleHelp size={16} color={open ? orange[500] : navy[400]} />
          </Pressable>
        )}
      </View>
      {help && open && (
        <View style={styles.bubble} accessibilityLiveRegion="polite">
          <AppText variant="caption" color={navy[700]}>
            {help}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bubble: {
    backgroundColor: orange[50],
    borderColor: orange[200],
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
