import { extractYoutubeVideoId } from './youtube';

describe('extractYoutubeVideoId', () => {
  it.each([
    ['https://www.youtube.com/watch?v=SfLzykfp_dg', 'SfLzykfp_dg'],
    ['https://youtube.com/watch?v=SfLzykfp_dg&t=120s', 'SfLzykfp_dg'],
    ['https://m.youtube.com/watch?feature=share&v=NOyD8Xid9Mw', 'NOyD8Xid9Mw'],
    ['https://youtu.be/5V5QugxC7cs', '5V5QugxC7cs'],
    ['https://youtu.be/5V5QugxC7cs?si=abc123', '5V5QugxC7cs'],
    ['https://www.youtube.com/shorts/SfLzykfp_dg', 'SfLzykfp_dg'],
    ['https://www.youtube.com/live/SfLzykfp_dg?feature=shared', 'SfLzykfp_dg'],
    ['  https://www.youtube.com/embed/SfLzykfp_dg  ', 'SfLzykfp_dg'],
  ])('reads %s', (url, id) => {
    expect(extractYoutubeVideoId(url)).toBe(id);
  });

  it.each([
    'SfLzykfp_dg',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/channel/UC1234567890',
    'https://example.com/watch?v=SfLzykfp_dg',
    'https://youtube.com.evil.example/watch?v=SfLzykfp_dg',
    'javascript:alert(1)',
    'not a url',
  ])('rejects %s', (url) => {
    expect(extractYoutubeVideoId(url)).toBeUndefined();
  });
});
