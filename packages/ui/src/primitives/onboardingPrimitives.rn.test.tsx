import { render, screen, fireEvent } from '@testing-library/react-native';
import { Button } from './Button';
import { ProgressDots } from './ProgressDots';

describe('Button', () => {
  it.each([
    ['primary', 'bg-clay-fill'],
    ['pine', 'bg-pine'],
    ['ghost', 'border-line']
  ] as const)('%s variant uses %s', (variant, cls) => {
    render(<Button variant={variant} label="Go" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Go' }).props.className).toContain(cls);
  });
  it('fires onPress', () => {
    const onPress = jest.fn();
    render(<Button variant="primary" label="Go" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'Go' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('ProgressDots', () => {
  it('announces the step and marks exactly one dot current', () => {
    render(<ProgressDots count={3} current={1} />);
    expect(screen.getByLabelText('Step 2 of 3')).toBeTruthy();
    expect(screen.getAllByTestId('dot-on')).toHaveLength(1);
    expect(screen.getAllByTestId('dot')).toHaveLength(2);
  });
});
