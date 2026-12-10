import { render, screen } from '@testing-library/react-native';
import { FaceGlyph } from './FaceGlyph';
import { FACE_COUNT, FACE_LABELS, faceReceiptText } from './faces';

describe('faces', () => {
  it('has five labels good → hard', () => {
    expect(FACE_COUNT).toBe(5);
    expect(FACE_LABELS).toHaveLength(5);
    expect(FACE_LABELS[0]).toBe('a good day');
    expect(FACE_LABELS[4]).toBe('a hard day');
  });
  it('the receipt echoes her own words — no comparison to yesterday she never made', () => {
    FACE_LABELS.forEach((label, i) => expect(faceReceiptText(i)).toBe(label));
  });
  it('renders an svg with the selected treatment', () => {
    render(<FaceGlyph index={0} selected />);
    // react-native-svg's Circle is a library-specific host component with no
    // accessible role, so the low-level UNSAFE_ query is the right tool here.
    expect(screen.UNSAFE_getByProps({ fill: '#c4674a' })).toBeTruthy();
  });
});
