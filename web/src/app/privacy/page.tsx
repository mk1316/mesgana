import Link from 'next/link'
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Shield } from "lucide-react"
import Header from '@/components/Header'
import Footer from '@/components/Footer'

export default function Privacy() {
  return (
    <div className="container max-w-4xl mx-auto px-4 py-8">
      <Header>
        <Button variant="ghost" asChild className="mb-4">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Mesgana
          </Link>
        </Button>
        <h1 className="text-3xl font-bold text-foreground">Privacy Policy</h1>
        <p className="text-muted-foreground">
          <strong>Last updated:</strong> December 26, 2026
        </p>
      </Header>
      
      <Card className="my-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-mesgana-accent" />
            In short
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p>
            Mesgana has no accounts and does not ask for your name. Your favorites and settings are saved on your phone.
            The app sends us information about how it is used, and your message if you send feedback.
          </p>

          <Separator />

          <div>
            <h3 className="text-xl font-semibold mb-3 text-foreground">Saved on your phone</h3>
            <p className="text-muted-foreground mb-4">
              Your language, theme, text size, favorites and recently opened hymns are saved on your phone. The app also counts how often it is opened, to decide when to ask for a review. If your phone makes backups, these may be part of them.
            </p>
          </div>

          <Separator />

          <div>
            <h3 className="text-xl font-semibold mb-3 text-foreground">How the app is used</h3>
            <p className="text-muted-foreground mb-4">
              The app sends us basic details about your phone and the app usage, through an analytics service. We use it to fix problems and improve the app.
            </p>
            <p className="text-muted-foreground mb-4">
              This information is linked to a random ID, not to your name, phone number or email address.
            </p>
          </div>

          <Separator />

          <div>
            <h3 className="text-xl font-semibold mb-3 text-foreground">Feedback you send</h3>
            <p className="text-muted-foreground mb-4">
              If you send feedback, we receive your message, the app version, your phone&rsquo;s system version and model, and your phone number or email address if you add it. It reaches us through an email service. We use it only to read, answer and act on your feedback.
            </p>
          </div>

          <Separator />

          <div>
            <h3 className="text-xl font-semibold mb-3 text-foreground">Deleting information</h3>
            <p className="text-muted-foreground mb-4">
              Uninstalling the app removes what it saved on your phone. To ask about or delete information you already sent, write to us at{' '}
              <a href="mailto:support@mesgana.com" className="text-mesgana-accent hover:underline">
                support@mesgana.com
              </a>.
            </p>
          </div>
        </CardContent>
      </Card>
      
      <Footer />
    </div>
  )
}
