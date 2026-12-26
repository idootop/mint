export const CardText = (props) => {
  return (
    <h1
      {...props}
      style={{
        ...props.style,
        color: 'var(--background)',
        background: 'var(--foreground)',
        padding: '10px 20px',
      }}
    />
  );
};
