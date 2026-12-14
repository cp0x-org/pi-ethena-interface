import { styled } from '@mui/material/styles';
import { TextField } from '@mui/material';

export const CustomInput = styled(TextField)({
  minWidth: 0,
  maxWidth: '100%',
  '& .MuiInputBase-root': {
    backgroundColor: 'var(--surface3)',
    '&:hover, &.Mui-disabled': { backgroundColor: 'var(--surface3)' },
    '&:has(.MuiInputBase-input[aria-invalid="true"])': { boxShadow: 'inset 0 0 0 1px var(--red)' }
  },
  '& .MuiInputBase-input': {
    boxSizing: 'border-box',
    fontSize: 'clamp(16px, 4.2vw, 24px)',
    fontWeight: 600,
    letterSpacing: 'var(--t-amount-tracking)',
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 'var(--lh-default)',
    padding: '12px 14px',
    height: 'auto',
    minWidth: '14ch',
    maxWidth: '100%',
    width: '100%',
    '@supports (field-sizing: content)': { fieldSizing: 'content', width: 'auto' },
    MozAppearance: 'textfield',
    '&::-webkit-outer-spin-button, &::-webkit-inner-spin-button': {
      WebkitAppearance: 'none',
      margin: 0
    }
  },
  '& .MuiInputBase-input::placeholder': {
    color: 'var(--dim)',
    fontWeight: 400,
    opacity: 1
  }
});
