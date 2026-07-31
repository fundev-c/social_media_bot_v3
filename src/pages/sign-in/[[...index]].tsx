import { SignIn } from '@clerk/nextjs'
import { Box, Container } from '@chakra-ui/react'

export default function SignInPage() {
  return (
    <Container maxW="md" py={20}>
      <Box display="flex" justifyContent="center">
        <SignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          appearance={{
            elements: {
              rootBox: { width: '100%' },
              card: { border: '1px solid #e2e8f0', borderRadius: '12px' },
            },
          }}
        />
      </Box>
    </Container>
  )
}