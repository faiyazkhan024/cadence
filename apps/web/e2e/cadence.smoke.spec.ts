import { expect, test } from '@playwright/test';
import { installCadenceMockApi } from './mock-api';

test.describe('Cadence E2E Smoke Flow', () => {
  test('registers user, creates workspace & sprint, manages tasks, drags Kanban cards, filters, and inspects analytics', async ({
    page,
  }) => {
    await installCadenceMockApi(page);

    // 1. Unauthenticated root redirects to Sign in, then register a new account
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sign in to Cadence' })).toBeVisible();

    await page.getByRole('link', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();

    await page.getByLabel('Full name').fill('E2E Engineer');
    await page.getByLabel('Work email').fill('e2e@cadence.dev');
    await page.getByLabel('Password', { exact: true }).fill('CadencePass123');
    await page.getByRole('button', { name: 'Create account' }).click();

    // 2. Zero-workspace onboarding -> Create workspace
    await expect(page.getByRole('heading', { name: 'Create your first workspace' })).toBeVisible();
    await page.getByRole('main').getByRole('button', { name: 'Create workspace' }).click();

    const createWsDialog = page.getByRole('dialog', { name: 'Create workspace' });
    await createWsDialog.getByLabel('Workspace name').fill('Core Engineering');
    await createWsDialog.getByRole('button', { name: 'Create workspace', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Tasks & Board' })).toBeVisible();

    // 3. Navigate to Sprints -> create & activate Sprint 14 -> verify global toast
    await page.getByRole('link', { name: 'Sprints' }).click();
    await expect(page.getByRole('heading', { name: 'Sprints', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'New sprint' }).click();
    const sprintDialog = page.getByRole('dialog', { name: 'Create sprint' });
    await sprintDialog.getByLabel('Sprint name').fill('Sprint 14');
    await sprintDialog.getByLabel(/Start date/i).fill('2026-12-15');
    await sprintDialog.getByLabel(/End date/i).fill('2026-12-28');
    await sprintDialog.getByRole('button', { name: 'Create sprint', exact: true }).click();

    await expect(page.getByText('Sprint 14', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Start sprint' }).click();
    await expect(page.getByText('Sprint 14 is now active')).toBeVisible();

    // 4. Return to Tasks & Board -> create two tasks
    await page.getByRole('link', { name: 'Tasks & Board' }).click();

    await page.getByRole('button', { name: 'New task' }).click();
    const taskDialog1 = page.getByRole('dialog', { name: 'Create task' });
    await taskDialog1.getByLabel('Title').fill('Implement OAuth2 PKCE');
    await taskDialog1.getByLabel('Status').selectOption('todo');
    await taskDialog1.getByLabel('Priority').selectOption('high');
    await taskDialog1.getByLabel('Sprint').selectOption({ label: 'Sprint 14' });
    await taskDialog1.getByRole('button', { name: 'Create task', exact: true }).click();

    await expect(
      page.getByRole('button', { name: 'Implement OAuth2 PKCE', exact: true }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'New task' }).click();
    const taskDialog2 = page.getByRole('dialog', { name: 'Create task' });
    await taskDialog2.getByLabel('Title').fill('Fix Kanban scroll');
    await taskDialog2.getByLabel('Status').selectOption('in_progress');
    await taskDialog2.getByLabel('Priority').selectOption('critical');
    await taskDialog2.getByRole('button', { name: 'Create task', exact: true }).click();

    await expect(
      page.getByRole('button', { name: 'Fix Kanban scroll', exact: true }),
    ).toBeVisible();

    // 5. Inspect TaskDetailDrawer -> add subtask, toggle it, add comment
    await page.getByRole('button', { name: 'Implement OAuth2 PKCE', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: 'Implement OAuth2 PKCE' });
    await expect(drawer).toBeVisible();

    await drawer.getByPlaceholder('Add subtask…').fill('Add PKCE verifier test');
    await drawer.getByRole('button', { name: 'Add' }).click();
    await expect(drawer.getByText('Add PKCE verifier test')).toBeVisible();
    await drawer.getByRole('checkbox').first().click();

    await drawer.getByPlaceholder('Write a comment…').fill('PKCE unit tests passing.');
    await drawer.getByRole('button', { name: 'Comment', exact: true }).click();
    await expect(drawer.getByText('PKCE unit tests passing.')).toBeVisible();

    await drawer.getByRole('button', { name: 'Close task detail drawer' }).click();

    // 6. Search & URL filtering in Table view
    await page.getByLabel('Search tasks').fill('PKCE');
    await page.getByLabel('Search tasks').press('Enter');
    await expect(page).toHaveURL(/q=PKCE/);
    await expect(
      page.getByRole('button', { name: 'Implement OAuth2 PKCE', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fix Kanban scroll', exact: true })).toBeHidden();

    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(
      page.getByRole('button', { name: 'Fix Kanban scroll', exact: true }),
    ).toBeVisible();

    // 7. Switch to 6-Column Kanban Board & drag task across columns
    await page.getByRole('button', { name: 'Board' }).click();
    await expect(page).toHaveURL(/view=board/);
    await expect(page.getByLabel('Kanban board')).toBeVisible();

    const dragHandle = page.getByRole('button', { name: 'Drag Implement OAuth2 PKCE' });
    const targetColumn = page.getByTestId('kanban-column-in_progress');

    const handleBox = await dragHandle.boundingBox();
    const targetBox = await targetColumn.boundingBox();
    if (!handleBox || !targetBox) {
      throw new Error('Expected Kanban drag handle and target column bounding boxes');
    }

    const startX = handleBox.x + handleBox.width / 2;
    const startY = handleBox.y + handleBox.height / 2;
    const endX = targetBox.x + targetBox.width / 2;
    const endY = targetBox.y + 90;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 12, startY + 4, { steps: 4 });
    await page.mouse.move(endX, endY, { steps: 14 });
    await page.mouse.up();

    await expect(targetColumn.getByText('Implement OAuth2 PKCE')).toBeVisible();
    await expect(page.getByText('Moved "Implement OAuth2 PKCE" to In Progress')).toBeVisible();

    // 8. Navigate to Analytics & verify KPIs + Recharts SVGs
    await page.getByRole('link', { name: 'Analytics' }).click();
    await expect(page.getByRole('heading', { name: 'Analytics', exact: true })).toBeVisible();
    await expect(page.getByLabel('Analytics KPIs')).toContainText('2');
    await expect(page.getByRole('region', { name: 'Sprint Burndown' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Sprint Velocity & Delivery' })).toBeVisible();

    // 9. Sign out cleanly back to /login
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in to Cadence' })).toBeVisible();
  });
});
