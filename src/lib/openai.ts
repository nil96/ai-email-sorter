import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export interface Category {
  id: string
  name: string
  description: string
}

export interface EmailData {
  id: string
  subject: string
  sender: string
  content: string
}

export interface CategorizationResult {
  categoryIds: string[]
  confidence: number
  reasoning: string
  success: boolean
  error?: string
}

export interface EmailSummary {
  summary: string
  keyPoints: string[]
  actionRequired: boolean
  sentiment: 'positive' | 'neutral' | 'negative'
}

/**
 * Categorize an email using OpenAI with multi-category support
 */
export async function categorizeEmail(
  email: EmailData, 
  categories: Category[]
): Promise<CategorizationResult> {
  try {
    // Build the prompt with user's categories
    const categoriesText = categories.map((cat, index) => 
      `${index + 1}. ${cat.name} (ID: ${cat.id}) - ${cat.description}`
    ).join('\n')

    const prompt = `You are an email categorization assistant. Analyze the email and determine which categories apply.

User's Categories:
${categoriesText}

Email to categorize:
Subject: "${email.subject || 'No Subject'}"
From: ${email.sender}
Content: "${email.content?.substring(0, 500) || 'No content'}..."

Instructions:
- Return an array of category IDs that best describe this email
- An email can belong to multiple categories if it genuinely fits multiple contexts
- Only return categories that are highly relevant (confidence > 70%)
- If no categories are a good fit, return an empty array
- Use the exact category IDs from the list above

Respond with valid JSON in this exact format:
{
  "categoryIds": ["category-id-1", "category-id-2"],
  "confidence": 85,
  "reasoning": "Brief explanation of why these categories were chosen"
}`

    console.log('🤖 Sending email to OpenAI for categorization:', email.subject)

    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are an expert email categorization assistant. Always respond with valid JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 200,
    })

    const responseText = response.choices[0]?.message?.content?.trim()
    
    if (!responseText) {
      throw new Error('Empty response from OpenAI')
    }

    console.log('🤖 OpenAI response:', responseText)

    // Parse the JSON response
    let parsedResponse
    try {
      parsedResponse = JSON.parse(responseText)
    } catch (parseError) {
      console.error('❌ Failed to parse OpenAI response:', responseText)
      throw new Error('Invalid JSON response from OpenAI')
    }

    // Validate the response structure
    if (!parsedResponse.categoryIds || !Array.isArray(parsedResponse.categoryIds)) {
      throw new Error('Invalid response format: missing or invalid categoryIds')
    }

    // Validate that all returned category IDs exist in user's categories
    const validCategoryIds = parsedResponse.categoryIds.filter((id: string) => 
      categories.some(cat => cat.id === id)
    )

    const result: CategorizationResult = {
      categoryIds: validCategoryIds,
      confidence: parsedResponse.confidence || 0,
      reasoning: parsedResponse.reasoning || 'No reasoning provided',
      success: true
    }

    console.log('✅ Email categorized successfully:', result)
    return result

  } catch (error) {
    console.error('❌ OpenAI categorization failed:', error)
    
    return {
      categoryIds: [],
      confidence: 0,
      reasoning: 'Failed to categorize email',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

/**
 * Generate a summary of an email
 */
export async function summarizeEmail(content: string, subject: string): Promise<EmailSummary> {
    // Handle emails with minimal or no content
    let emailText = ''
    if (content && content.trim().length > 0) {
        emailText = content.substring(0, 2000)
    } else {
        emailText = `This email appears to have no body content. Only subject line available: "${subject}"`
    }

    const prompt = `
Analyze and summarize this email:

SUBJECT: ${subject || 'No Subject'}
CONTENT: ${emailText}

Even if the email has minimal content, provide a meaningful summary based on available information.

Respond with JSON in this exact format:
{
  "summary": "2-3 sentence summary of the email (mention if content is minimal)",
  "keyPoints": ["key point 1", "key point 2", "key point 3"],
  "actionRequired": true_or_false,
  "sentiment": "positive_neutral_or_negative"
}
`

    try {
      console.log('🤖 Sending email to OpenAI for summarization:', subject)
      
      const response = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: 300,
      })

      const result = response.choices[0]?.message?.content
      if (!result) throw new Error('No response from OpenAI')

      console.log('✅ OpenAI summary generated successfully')
      return JSON.parse(result) as EmailSummary
    } catch (error) {
      console.error('❌ OpenAI summarization error:', error)
      return {
        summary: `Unable to generate summary for: ${subject || 'Unknown email'}`,
        keyPoints: ['Summary generation failed', 'Please try again'],
        actionRequired: false,
        sentiment: 'neutral'
      }
    }
  }

/**
 * Test the OpenAI connection
 */
export async function testOpenAIConnection(): Promise<boolean> {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: 'Say "OK" if you can read this.' }],
      max_tokens: 5,
    })
    
    return response.choices[0]?.message?.content?.includes('OK') || false
  } catch (error) {
    console.error('❌ OpenAI connection test failed:', error)
    return false
  }
}

/**
 * Legacy openaiClient object for backward compatibility
 * This maintains the existing API structure that other parts of the app expect
 */
export const openaiClient = {
  async categorizeEmail(subject: string, content: string, categoryNames: string[]) {
    // Convert categoryNames to Category objects for our function
    const categories = categoryNames.map((name, index) => ({
      id: `legacy-${index}`,
      name,
      description: `Category: ${name}`
    }))
    
    const emailData = {
      id: 'temp-id',
      subject,
      sender: 'unknown',
      content
    }
    
    const result = await categorizeEmail(emailData, categories)
    
    // Return in the format the old code expects
    return {
      category: result.categoryIds.length > 0 ? 
        categories.find(c => c.id === result.categoryIds[0])?.name || 'Other' : 'Other',
      confidence: result.confidence,
      reasoning: result.reasoning
    }
  },

  async summarizeEmail(subject: string, content: string) {
    return await summarizeEmail(content, subject)
  },

  async generateEmbedding(text: string) {
    // Placeholder for embeddings - return null for now
    // This can be implemented later if needed
    return null
  }
}