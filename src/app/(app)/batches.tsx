import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useCanWrite, useMembership } from '@/auth/AuthProvider';
import { batchSummary, KINDS, METHODS, runSummary } from '@/domain/media';
import { recipeLabel, scaleIngredients } from '@/domain/recipes';
import type { MediaKind, SterilizationMethod } from '@/domain/types';
import { createBatch, createRun, listBatches, listRecipes, listRuns } from '@/lib/api';
import { errorMessage } from '@/lib/supabase';
import { useData } from '@/lib/useData';
import { Button, Card, Choices, ErrorText, Field, LinkText, Menu, Muted, Screen, SectionTitle, useStyles } from '@/ui/components';
import { IngredientCard } from '@/ui/Ingredients';
import { RecordRow } from '@/ui/SourcePlates';
import { space } from '@/ui/theme';

/** A positive number from a text field, or null when blank. */
function numberOrNull(text: string): number | null {
  const n = Number(text.replace(',', '.'));
  return text.trim() && Number.isFinite(n) && n > 0 ? n : null;
}

type Form = 'batch' | 'run' | null;

// Log a sterilization run, then the media batches that went through it, before
// pouring or loading. Transfers can then record their batch, which is what the
// contamination trace compares.
// The lists come first; each form opens in place from its own "New …" button.
export default function Batches() {
  const s = useStyles();
  const { account_id } = useMembership();
  const canWrite = useCanWrite();
  const runs = useData(() => listRuns());
  const batches = useData(() => listBatches());
  const recipes = useData(() => listRecipes());

  const [open, setOpen] = useState<Form>(null);

  const [method, setMethod] = useState<SterilizationMethod>('pressure_cooker');
  const [psi, setPsi] = useState('15');
  const [minutes, setMinutes] = useState('');
  const [runNotes, setRunNotes] = useState('');

  const [kind, setKind] = useState<MediaKind>('agar');
  const [recipe, setRecipe] = useState('');
  const [runId, setRunId] = useState('');
  const [recipeId, setRecipeId] = useState('');
  const [volume, setVolume] = useState('');

  const [busy, setBusy] = useState<'run' | 'batch' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function addRun() {
    setBusy('run');
    setError(null);
    try {
      const r = await createRun({
        accountId: account_id,
        method,
        psi: numberOrNull(psi),
        minutes: numberOrNull(minutes),
        notes: runNotes,
      });
      setMinutes('');
      setRunNotes('');
      setRunId(r.id); // the next batch most likely went through this run
      setSaved(`Logged ${r.code}`);
      await runs.reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function addBatch() {
    setBusy('batch');
    setError(null);
    try {
      const b = await createBatch({
        accountId: account_id,
        kind,
        recipe,
        runId: runId || null,
        recipeId: chosen?.id ?? null,
        volumeMl: numberOrNull(volume) ?? chosen?.volume_ml ?? null,
      });
      setRecipe('');
      setVolume('');
      setSaved(`Logged ${b.code}`);
      await batches.reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  function openForm(form: Form) {
    setError(null);
    setOpen(form);
  }

  const recentRuns = (runs.data ?? []).slice(0, 6);
  const kindRecipes = (recipes.data ?? []).filter((r) => r.kind === kind);
  const chosen = kindRecipes.find((r) => r.id === recipeId) ?? null;
  const batchMl = numberOrNull(volume) ?? chosen?.volume_ml ?? null;

  const batchForm = (
    <Card style={{ gap: space.lg }}>
      <Text accessibilityRole="header" style={s.heading}>
        Media batch
      </Text>
      <Choices<MediaKind> label="Kind" value={kind} onChange={setKind} options={KINDS} />
      <ErrorText onRetry={() => void recipes.reload()}>{recipes.error}</ErrorText>
      {kindRecipes.length > 0 ? (
        <Choices<string>
          label="Recipe"
          value={chosen ? chosen.id : ''}
          onChange={setRecipeId}
          options={[{ value: '', label: 'None' }, ...kindRecipes.map((r) => ({ value: r.id, label: recipeLabel(r) }))]}
        />
      ) : recipes.loading && !recipes.data ? (
        <Muted>Loading recipes…</Muted>
      ) : (
        <LinkText title="Save a recipe to pick it here ›" onPress={() => router.push('/recipes/edit')} />
      )}
      {chosen && (
        <>
          <Field
            label="Batch size (ml)"
            value={volume}
            onChangeText={setVolume}
            keyboardType="numeric"
            placeholder={String(chosen.volume_ml)}
          />
          <IngredientCard
            ingredients={scaleIngredients(chosen.ingredients, chosen.volume_ml, batchMl ?? chosen.volume_ml)}
            volumeMl={batchMl ?? chosen.volume_ml}
          />
        </>
      )}
      <Field
        label={chosen ? 'Recipe notes (optional)' : 'Recipe (optional)'}
        value={recipe}
        onChangeText={setRecipe}
        placeholder={chosen ? 'Used dark malt this time' : 'MEA 2%, 500 ml'}
      />
      <Choices<string>
        label="Sterilized in"
        value={recentRuns.some((r) => r.id === runId) ? runId : ''}
        onChange={setRunId}
        options={[{ value: '', label: 'Not recorded' }, ...recentRuns.map((r) => ({ value: r.id, label: r.code }))]}
      />
      <Button title="Log batch" icon="check" onPress={addBatch} busy={busy === 'batch'} />
      <Button title="Close" variant="secondary" onPress={() => openForm(null)} accessibilityLabel="Close the batch form" />
    </Card>
  );

  const runForm = (
    <Card style={{ gap: space.lg }}>
      <Text accessibilityRole="header" style={s.heading}>
        Sterilization or pasteurization run
      </Text>
      <Choices<SterilizationMethod> label="Method" value={method} onChange={setMethod} options={METHODS} />
      <View style={[s.row, { alignItems: 'flex-start' }]}>
        <View style={{ flex: 1 }}>
          <Field label="PSI" value={psi} onChangeText={setPsi} keyboardType="numeric" placeholder="15" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Minutes" value={minutes} onChangeText={setMinutes} keyboardType="numeric" placeholder="90" />
        </View>
      </View>
      <Field label="Notes (optional)" value={runNotes} onChangeText={setRunNotes} placeholder="Full load, 20 jars" />
      <Button title="Log run" icon="check" onPress={addRun} busy={busy === 'run'} />
      <Button title="Close" variant="secondary" onPress={() => openForm(null)} accessibilityLabel="Close the run form" />
    </Card>
  );

  return (
    <Screen>
      {saved && (
        <Card>
          <Text style={s.bodyStrong}>{saved}. Write the code on the jar or sleeve.</Text>
        </Card>
      )}
      <ErrorText>{error}</ErrorText>

      {canWrite && (
        <View style={{ gap: space.sm }}>
          {open === 'batch' ? (
            batchForm
          ) : (
            // The one main action while no form is open.
            <Button title="New batch" icon="plus" variant={open === null ? 'primary' : 'secondary'} onPress={() => openForm('batch')} />
          )}
          {open === 'run' ? runForm : <Button title="New run" icon="plus" variant="secondary" onPress={() => openForm('run')} />}
        </View>
      )}

      <View style={{ gap: space.sm }}>
        <SectionTitle>Recent batches</SectionTitle>
        <ErrorText onRetry={() => void batches.reload()}>{batches.error}</ErrorText>
        {batches.loading && !batches.data && <Muted>Loading…</Muted>}
        {batches.data?.length === 0 && <Muted>No batches yet.</Muted>}
        {!!batches.data?.length && (
          <Menu>
            {batches.data.map((b) => (
              <RecordRow
                key={b.id}
                icon="batch"
                code={b.code}
                summary={batchSummary(b)}
                onPress={() => router.push({ pathname: '/batch/[id]', params: { id: b.id } })}
              />
            ))}
          </Menu>
        )}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionTitle>Recent runs</SectionTitle>
        <ErrorText onRetry={() => void runs.reload()}>{runs.error}</ErrorText>
        {runs.loading && !runs.data && <Muted>Loading…</Muted>}
        {runs.data?.length === 0 && <Muted>No runs yet.</Muted>}
        {!!runs.data?.length && (
          <Menu>
            {runs.data.map((r) => (
              <RecordRow
                key={r.id}
                icon="refresh"
                code={r.code}
                summary={[runSummary(r), r.notes].filter(Boolean).join(' · ')}
                onPress={() => router.push({ pathname: '/run/[id]', params: { id: r.id } })}
              />
            ))}
          </Menu>
        )}
      </View>
    </Screen>
  );
}
