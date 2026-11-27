import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { api, as } from './helpers';

const picture = () => sharp({ create: { width: 900, height: 300, channels: 3, background: '#1d4ed8' } }).png().toBuffer();

describe('shop banners', () => {
  it('admin adds banners; the shop shows only those on and inside their dates', async () => {
    const admin = await as('t_admin');
    const img = await picture();

    expect((await api().post('/api/banners').set(admin).field('title', 'x')).status).toBe(400); // no picture
    expect((await api().post('/api/banners').set(admin).attach('image', img, 'b.png').field('linkUrl', 'javascript:alert(1)')).status).toBe(400);
    expect((await api().post('/api/banners').set(await as('t_employee')).attach('image', img, 'b.png')).status).toBe(403);

    const now = await api().post('/api/banners').set(admin).attach('image', img, 'b.png').field('title', 'ໂປຣ').field('linkUrl', '/?category=1');
    expect(now.status).toBe(201);
    expect(now.body.data.banner.imageUrl).toMatch(/^\/uploads\/banners\/.+\.webp$/);
    const later = await api().post('/api/banners').set(admin).attach('image', img, 'b.png')
      .field('startsAt', new Date(Date.now() + 86_400_000).toISOString());
    const off = await api().post('/api/banners').set(admin).attach('image', img, 'b.png').field('isActive', 'false');

    const shown = (await api().get('/api/banners')).body.data.banners.map((b: any) => b.bannerId);
    expect(shown).toEqual([now.body.data.banner.bannerId]);

    // Edit words only (no new picture), then delete everything again.
    const edited = await api().put(`/api/banners/${now.body.data.banner.bannerId}`).set(admin).field('title', 'ໂປຣໃໝ່');
    expect(edited.body.data.banner).toMatchObject({ title: 'ໂປຣໃໝ່', imageUrl: now.body.data.banner.imageUrl });
    for (const res of [now, later, off]) expect((await api().delete(`/api/banners/${res.body.data.banner.bannerId}`).set(admin)).status).toBe(200);
  });
});
