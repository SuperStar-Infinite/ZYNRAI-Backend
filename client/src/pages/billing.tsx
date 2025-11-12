import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, Star, Zap, CheckCircle } from "lucide-react";

// Simple billing preview page

export default function Billing() {
  const plans = [
    {
      id: 'basic',
      name: 'Basic Plan',
      description: 'Perfect for small restaurants',
      price: '$99',
      features: [
        'Menu Management',
        'AI Recommendations',
        'Basic Analytics',
        '500 phone calls/month',
        '100 AI requests/month'
      ]
    },
    {
      id: 'pro',
      name: 'Pro Plan',
      description: 'Great for growing restaurants',
      price: '$199',
      features: [
        'Everything in Basic',
        'Advanced Analytics',
        'Priority Support',
        '1,500 phone calls/month',
        '500 AI requests/month'
      ],
      popular: true
    },
    {
      id: 'enterprise',
      name: 'Enterprise Plan',
      description: 'For large restaurant chains',
      price: '$399',
      features: [
        'Everything in Pro',
        'Custom Integrations',
        'Dedicated Manager',
        '5,000 phone calls/month',
        '2,000 AI requests/month'
      ]
    }
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold">Choose Your Plan</h1>
        <p className="text-gray-600">Select the plan that best fits your restaurant's needs</p>
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 max-w-2xl mx-auto">
          <p className="text-blue-800 text-sm">
            <strong>Stripe Integration Required:</strong> To activate billing and payments, please provide your Stripe API keys in the settings. 
            This will enable secure payment processing and subscription management.
          </p>
        </div>
      </div>

      {/* Pricing Plans */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
        {plans.map((plan) => (
          <Card key={plan.id} className={`relative ${plan.popular ? 'border-blue-500 shadow-lg' : ''}`}>
            {plan.popular && (
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <div className="bg-blue-500 text-white px-3 py-1 rounded-full text-sm flex items-center gap-1">
                  <Star className="h-3 w-3" />
                  Most Popular
                </div>
              </div>
            )}
            
            <CardHeader className="text-center">
              <CardTitle className="text-xl">{plan.name}</CardTitle>
              <CardDescription>{plan.description}</CardDescription>
              <div className="mt-4">
                <span className="text-3xl font-bold">{plan.price}</span>
                <span className="text-gray-600">/month</span>
              </div>
            </CardHeader>
            
            <CardContent className="space-y-4">
              <ul className="space-y-2">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    {feature}
                  </li>
                ))}
              </ul>
              
              <Button 
                className={`w-full ${plan.popular ? 'bg-blue-500 hover:bg-blue-600' : ''}`}
                variant={plan.popular ? 'default' : 'outline'}
                disabled
              >
                Choose {plan.name}
              </Button>
              
              <p className="text-xs text-gray-500 text-center">
                Available after Stripe configuration
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Features Comparison */}
      <div className="max-w-4xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Payment Processing Features
            </CardTitle>
            <CardDescription>
              Complete POS and billing capabilities coming soon
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-semibold mb-3">Subscription Management</h4>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• Monthly billing automation</li>
                  <li>• Usage-based pricing for overages</li>
                  <li>• Invoice generation and receipts</li>
                  <li>• Payment method management</li>
                </ul>
              </div>
              
              <div>
                <h4 className="font-semibold mb-3">Usage Analytics</h4>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li>• Phone call tracking and billing</li>
                  <li>• AI request usage monitoring</li>
                  <li>• Monthly usage reports</li>
                  <li>• Cost optimization insights</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}