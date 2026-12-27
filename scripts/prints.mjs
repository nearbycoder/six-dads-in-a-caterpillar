import sharp from 'sharp';
for (const name of ['wave', 'cake', 'roof', 'slide', 'lights', 'poster']) {
  await sharp('site/media/' + name + '.jpg')
    .resize(1100)
    .webp({ quality: 84, effort: 5 })
    .toFile('site/media/' + name + '.webp');
}
await sharp('site/media/cover.jpg')
  .resize({ width: 1200, height: 630, fit: 'contain', background: '#fff2d3' })
  .jpeg({ quality: 91, mozjpeg: true })
  .toFile('site/media/social.jpg');
