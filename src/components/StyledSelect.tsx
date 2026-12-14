import { Select, SelectProps, styled } from '@mui/material';

export const StyledSelect = styled((props: SelectProps) => <Select {...props} />)({
  minWidth: 0,
  maxWidth: '100%',
  backgroundColor: 'var(--surface3)',
  '&:hover': { backgroundColor: 'var(--menu-hover)' },
  '&:hover .MuiSelect-icon': { color: 'var(--ink2)' },
  '&.Mui-disabled': { backgroundColor: 'var(--surface3)' },
  '&& .MuiSelect-select': {
    paddingBlock: '12px',
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    textOverflow: 'clip'
  }
});
