// The page Firefox makes round a picture file: ImageDocument.cpp, ImageDocument.css and TopLevelImageDocument.css.
import dark from './icons/imagedoc-darknoise.png?url';
import light from './icons/imagedoc-lightnoise.png?url';

const text = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** ImageTitleWithDimensions2AndFile */
export const imageTitle = (name: string, mime: string, w: number, h: number) => `${name} (${mime.slice(6).toUpperCase()} Image, ${w}\u00a0×\u00a0${h} pixels)`;

function seeThrough(img: HTMLImageElement): boolean {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d')!;
  c.drawImage(img, 0, 0, 64, 64);
  return c.getImageData(0, 0, 64, 64).data.some((v, i) => i % 4 === 3 && v < 255);
}

export async function imagePage(name: string, mime: string, url: string): Promise<{ title: string; html: string }> {
  if (mime === 'image/svg+xml') return { title: '', html: `<style>body { margin: 0 } img { display: block }</style><img src="${text(url)}" alt="">` };
  const img = Object.assign(new Image(), { src: url });
  const css = (more: string) => `<style>:root { color: #eee; background: url("${dark}") fixed } body { margin: 0 } ${more}</style>`;
  try {
    await img.decode();
  } catch {
    return { title: `${name} (${mime.slice(6).toUpperCase()} Image)`, html: `${css('')}The image “${text(name)}” cannot be displayed because it contains errors.` };
  }
  const { naturalWidth: w, naturalHeight: h } = img;
  // ponytail: the title does not say "Scaled (50%)" while the picture is shrunk to fit
  const html = `${css(`
    img { position: absolute; inset: 0; margin: auto; max-width: 100%; max-height: 100% }
    .transparent { background: hsl(0 0% 90%) url("${light}") }
    .small { cursor: zoom-in }
    .full { max-width: none; max-height: none; cursor: zoom-out }
    .full.tall { margin-top: 0 }
  `)}<img src="${text(url)}" alt="${text(name)}"${seeThrough(img) ? ' class="transparent"' : ''}><script>
    const c = document.images[0].classList, look = () => {
      const tall = ${h} > innerHeight, over = tall || ${w} > innerWidth;
      if (!over) c.remove('full');
      c.toggle('tall', tall);
      c.toggle('small', over && !c.contains('full'));
    };
    document.images[0].onclick = () => (c.toggle('full'), look());
    onresize = look;
    look();
  </script>`;
  return { title: imageTitle(name, mime, w, h), html };
}
