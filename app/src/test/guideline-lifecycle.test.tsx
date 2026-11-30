import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import GuidelineLifecycle from '../clinical-note/GuidelineLifecycle';

const status = {
  schema: 'emergency.guideline-update-lifecycle.v1',
  monitoring: { automatic_monitor_active: false, state: 'monitoring_unavailable_or_not_run', documented_checks: { last_global_review: '2026-09-27', latest_module_check: '2026-11-20' } },
  events: [], pending_review_events: [], clinical_content_mutated: false, last_checked_mutated: false,
  dependencies: [{ source_id: 'ESC-HF-2021-2023', current_status: 'DRAFT_SELF_REVIEW_NOT_ADMITTED', affected_modules: ['tx-eap-acute-pulmonary-edema-adult'], affected_rules: ['CONF-01'] }],
};

describe('Guideline lifecycle panel', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('states that no automatic monitoring exists and shows only documented checks', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(status), { status: 200, headers: { 'content-type': 'application/json' } })));
    render(<GuidelineLifecycle />);
    await userEvent.click(screen.getByTestId('guideline-lifecycle-load'));
    expect(await screen.findByTestId('guideline-lifecycle-monitor')).toHaveTextContent(/no/i);
    expect(screen.getByTestId('guideline-lifecycle-status')).toHaveTextContent('2026-09-27');
    expect(screen.getByText(/ESC-HF-2021-2023/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /aplicar|apply/i })).toBeNull();
  });
  it('shows a failure instead of a monitoring claim when the status cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    render(<GuidelineLifecycle />);
    await userEvent.click(screen.getByTestId('guideline-lifecycle-load'));
    await waitFor(() => expect(screen.getByTestId('guideline-lifecycle-failed')).toBeInTheDocument());
    expect(screen.queryByTestId('guideline-lifecycle-monitor')).toBeNull();
  });
});
