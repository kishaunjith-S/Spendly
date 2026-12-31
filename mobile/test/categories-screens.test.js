import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { CATEGORIES, loggedIn } from './helpers';
import http from './mockHttp';

const problem = (status, code, title, errors = []) => ({ isAxiosError: true,
  response: { status, data: { code, title, detail: '', errors }, headers: {} } });

/** A fake server holding the categories, so archiving shows up everywhere afterwards. */
async function open(url, { post, put } = {}) {
  await loggedIn();
  let list = CATEGORIES.map((c) => ({ ...c }));
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (path, config) => {
    if (path === '/api/v1/categories') {
      const all = config?.params?.includeArchived;
      return { data: { categories: all ? list : list.filter((c) => !c.archived) } };
    }
    return get(path, config);
  });
  const refresh = http.post.getMockImplementation();
  http.post.mockImplementation(async (path, body) => {
    const action = /^\/api\/v1\/categories\/(\w+)\/(archive|restore)$/.exec(path);
    if (action) {
      list = list.map((c) => (c.id === action[1] ? { ...c, archived: action[2] === 'archive' } : c));
      return { data: list.find((c) => c.id === action[1]) };
    }
    if (path === '/api/v1/categories') {
      if (post) return post(body);
      const made = { ...body, id: 'new1', position: 16, fallback: false, archived: false, recentUses: 0, version: 0 };
      list = [...list, made];
      return { status: 201, data: made };
    }
    return refresh(path, body);
  });
  http.put.mockImplementation(async (path, body) => {
    if (put) return put(path, body);
    const id = path.split('/').at(-1);
    list = list.map((c) => (c.id === id ? { ...c, ...body, version: c.version + 1 } : c));
    return { data: list.find((c) => c.id === id) };
  });
  await renderRouter('./app', { initialUrl: url });
}

const posts = (path) => http.post.mock.calls.filter(([p]) => p === path);

describe('Categories screens', () => {
  it('Settings opens the list, which shows each kind', async () => {
    await open('/settings');
    await fireEvent.press(await screen.findByRole('button', { name: 'Categories' }));
    expect(await screen.findByRole('header', { name: 'Categories' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Food' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Salary' })).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'Income' }));
    expect(await screen.findByRole('button', { name: 'Salary' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Food' })).toBeNull();
  });

  it('adds a category', async () => {
    await open('/categories');
    await fireEvent.press(await screen.findByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('header', { name: 'Add a category' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Pets');
    await fireEvent.press(screen.getByRole('button', { name: 'pets' }));
    await fireEvent.press(screen.getByRole('button', { name: 'teal' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add category' }));

    await waitFor(() => expect(posts('/api/v1/categories')).toHaveLength(1));
    expect(posts('/api/v1/categories')[0][1]).toEqual({ kind: 'expense', name: 'Pets', icon: 'pets', colour: 'teal' });
    expect(await screen.findByRole('header', { name: 'Categories' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Pets' })).toBeTruthy();
  });

  it('adds an income category from the Income list', async () => {
    await open('/categories');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Income' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Rent received');
    await fireEvent.press(screen.getByRole('button', { name: 'Add category' }));
    await waitFor(() => expect(posts('/api/v1/categories')[0][1]).toMatchObject({ kind: 'income' }));
  });

  it('edits and shows a name clash under the field', async () => {
    await open('/category/groceries', { put: async () => {
      throw problem(400, 'validation', 'Some fields need attention',
        [{ field: 'name', message: 'You already have a category called this. Choose another name.' }]);
    } });
    expect(await screen.findByRole('header', { name: 'Edit category' })).toBeTruthy();
    expect(screen.getByLabelText('Name').props.value).toBe('Groceries');
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Food');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('You already have a category called this. Choose another name.')).toBeTruthy();
    expect(http.put.mock.calls[0]).toEqual(['/api/v1/categories/groceries',
      { name: 'Food', icon: 'groceries', colour: 'blue', version: 0 }]);
  });

  it('reloads after a change made somewhere else', async () => {
    await open('/category/groceries', { put: async () => { throw problem(409, 'conflict', 'This changed somewhere else'); } });
    await screen.findByRole('header', { name: 'Edit category' });
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('This changed somewhere else. We’ve loaded the latest version.')).toBeTruthy();
  });

  it('archives with the note, and quick add stops offering it', async () => {
    await open('/category/groceries');
    expect(await screen.findByText('Past expenses keep this category.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Archive category' }));

    await waitFor(() => expect(posts('/api/v1/categories/groceries/archive')).toHaveLength(1));
    expect(await screen.findByRole('header', { name: 'Categories' })).toBeTruthy();
    expect(await screen.findByText('Archived')).toBeTruthy();

    await renderRouter('./app', { initialUrl: '/add' });
    await screen.findByLabelText('Amount');
    expect(screen.queryByRole('button', { name: 'Groceries' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'More' }));
    expect(screen.queryByRole('button', { name: /^Groceries/ })).toBeNull();
  });

  it('never offers to archive Other', async () => {
    await open('/category/other');
    await screen.findByRole('header', { name: 'Edit category' });
    expect(screen.queryByRole('button', { name: 'Archive category' })).toBeNull();
    expect(screen.getByText('Quick add always needs an Other category. You can rename it.')).toBeTruthy();
  });

  it('restores an archived category', async () => {
    await open('/category/groceries');
    await fireEvent.press(await screen.findByRole('button', { name: 'Archive category' }));
    await screen.findByText('Archived');
    await fireEvent.press(await screen.findByRole('button', { name: 'Groceries' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Restore category' }));

    await waitFor(() => expect(posts('/api/v1/categories/groceries/restore')).toHaveLength(1));
  });

  it('names icons and colours for screen readers, and marks the chosen one', async () => {
    await open('/category/food');
    await screen.findByRole('header', { name: 'Edit category' });
    expect(screen.getByRole('button', { name: 'food', selected: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'coffee', selected: false })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'coffee' }));
    expect(screen.getByRole('button', { name: 'coffee', selected: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'blue', selected: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'personal care' })).toBeTruthy();
  });
});
