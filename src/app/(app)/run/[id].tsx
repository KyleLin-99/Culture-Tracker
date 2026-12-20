import { router, Stack, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { batchSummary, runSummary } from "@/domain/media";
import { batchesInRun, getRun, itemsOnBatches } from "@/lib/api";
import { useData } from "@/lib/useData";
import {
  Card,
  ErrorText,
  LinkText,
  Loading,
  Menu,
  Muted,
  Screen,
  SectionTitle,
  useStyles,
} from "@/ui/components";
import { RecordRow, SourcePlates } from "@/ui/SourcePlates";
import { space } from "@/ui/theme";

// One sterilization run: the batches that went through it, every culture made on
// those, and whether they contaminate more than the rest of the lab (a weak run).
export default function RunDetail() {
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const run = useData(() => getRun(id), id);
  const batches = useData(() => batchesInRun(id), id);
  // 'loaded:' so a run with no batches still loads (as none) once its batches arrive.
  const batchKey = batches.data
    ? `loaded:${batches.data.map((b) => b.id).join(",")}`
    : "";
  const items = useData(
    () =>
      batches.data
        ? itemsOnBatches(batches.data.map((b) => b.id))
        : Promise.resolve(null),
    batchKey,
  );
  const r = run.data;

  if (run.loading && !r) return <Loading />;

  return (
    <Screen>
      <Stack.Screen options={{ title: r?.code ?? "Run" }} />
      <LinkText
        title="‹ Batches and runs"
        onPress={() => router.dismissTo("/batches")}
      />
      <ErrorText onRetry={() => void run.reload()}>{run.error}</ErrorText>
      <ErrorText onRetry={() => void items.reload()}>{items.error}</ErrorText>
      {r && (
        <>
          <Card style={{ gap: space.sm }}>
            <Text style={s.eyebrow}>Sterilization run</Text>
            <Text style={s.code}>{r.code}</Text>
            <Muted>{runSummary(r)}</Muted>
            {r.notes ? <Text style={s.body}>{r.notes}</Text> : null}
          </Card>

          <View style={{ gap: space.sm }}>
            <SectionTitle>Batches in this run</SectionTitle>
            <ErrorText onRetry={() => void batches.reload()}>
              {batches.error}
            </ErrorText>
            {batches.loading && !batches.data && <Muted>Loading…</Muted>}
            {batches.data?.length === 0 && (
              <Muted>No batches recorded for this run.</Muted>
            )}
            {!!batches.data?.length && (
              <Menu>
                {batches.data.map((b) => (
                  <RecordRow
                    key={b.id}
                    icon="batch"
                    code={b.code}
                    summary={batchSummary(b, { withRun: false })}
                    onPress={() =>
                      router.push({
                        pathname: "/batch/[id]",
                        params: { id: b.id },
                      })
                    }
                  />
                ))}
              </Menu>
            )}
          </View>

          <SourcePlates
            madeOn={r.run_on}
            items={items.data}
            pick={(row) => row.run_id === id}
            emptyText="None yet. Cultures show here once they're made on a batch from this run."
          />
        </>
      )}
    </Screen>
  );
}
