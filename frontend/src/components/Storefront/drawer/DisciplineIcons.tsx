interface IconProps {
  className?: string;
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ArrowRightIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.75 9H14.25M14.25 9L9.75 4.5M14.25 9L9.75 13.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeartIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 17.25S3.25 13 3.25 7.75A3.75 3.75 0 0 1 10 5.5a3.75 3.75 0 0 1 6.75 2.25C16.75 13 10 17.25 10 17.25Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function UserIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="10"
        cy="6.75"
        r="3.25"
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <path
        d="M4 16.5C4.6 13.6 7 12 10 12C13 12 15.4 13.6 16 16.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DisciplineIcon({
  disciplineId,
  className,
}: {
  disciplineId: string;
  className?: string;
}) {
  switch (disciplineId) {
    case 'running':
      return (
        <svg
          className={className}
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 16.5H13.5C16.8 16.5 19.5 14.5 21 12L17.2 8.5L14.5 11.2L10.5 7.5L5.2 12.2L3 16.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M2.5 19.5H19.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'futbol':
      return (
        <svg
          className={className}
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M12 7.5L15.6 10.1L14.2 14.3H9.8L8.4 10.1L12 7.5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M12 3.5V7.5M15.6 10.1L19.8 8.9M14.2 14.3L16.8 18.6M9.8 14.3L7.2 18.6M8.4 10.1L4.2 8.9"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'basquet':
      return (
        <svg
          className={className}
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M3.7 12H20.3M12 3.7V20.3M6.3 5.8C8.3 8.1 9.2 10.1 9.2 12C9.2 13.9 8.3 15.9 6.3 18.2M17.7 5.8C15.7 8.1 14.8 10.1 14.8 12C14.8 13.9 15.7 15.9 17.7 18.2"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'tenis':
      return (
        <svg
          className={className}
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M6.2 6.2C9.2 9.2 9.2 14.8 6.2 17.8M17.8 6.2C14.8 9.2 14.8 14.8 17.8 17.8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'training':
      return (
        <svg
          className={className}
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6.5 8V16M17.5 8V16M4 9.5V14.5M20 9.5V14.5M6.5 12H17.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return (
        <svg
          className={className}
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 15.5V12.5C4 11.4 4.9 10.5 6 10.5H8.5L11.8 7.5L16.5 11.5H18.5C19.6 11.5 20.5 12.4 20.5 13.5V15.5H4Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M3.5 18H20.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
