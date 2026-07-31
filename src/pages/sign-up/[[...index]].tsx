import { SignUp } from '@clerk/nextjs'
import { Box, Container } from '@chakra-ui/react'

export default function SignUpPage() {
  return (
    <Container maxW="md" py={20}>
      <Box display="flex" justifyContent="center">
        <SignUp
          routing="path"
          path="/sign-up"
          signInUrl="/sign-in"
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