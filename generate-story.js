// ملف api/generate-story.js
import { GoogleGenerativeAI } from "@google/generative-ai";

export default async (req, res) => {
    // استخدم متغيرات البيئة لحفظ مفتاح API بشكل آمن
    const API_KEY = process.env.GEMINI_API_KEY; 
    const genAI = new GoogleGenerativeAI(API_KEY);

    if (req.method === 'POST') {
        const { pdfData, storySoFar, userChoice } = req.body;
        
        try {
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-preview-05-20" });

            // الحالة الأولى: معالجة ملف PDF لإنشاء بداية القصة
            if (pdfData) {
                const prompt = `
                    بناءً على ملف الـ PDF المرفق، أريد منك أن تلخص القصة الرئيسية.
                    بعد ذلك، قم بتأليف بداية لقصة تفاعلية جديدة مستوحاة من أسلوب القصة الأصلية وشخصياتها.
                    يجب أن يكون النص باللغة العربية الفصحى مع لمسة من اللهجة المصرية في الحوار إذا لزم الأمر.
                    بعد كتابة الجزء الأول، قم باقتراح ثلاثة قرارات جديدة يختار منها القارئ.
                    أعطني إجابتك على شكل JSON فقط، دون أي مقدمات أو خاتمات. يجب أن يكون الـ JSON بهذا التنسيق:
                    {
                      "story_text": "ملخص قصير للقصة المرفقة والجزء الأول من القصة الجديدة.",
                      "choices": [
                        "القرار الأول",
                        "القرار الثاني",
                        "القرار الثالث"
                      ]
                    }
                `;

                const result = await model.generateContent({
                    contents: [{
                        role: "user",
                        parts: [
                            { text: prompt },
                            {
                                inlineData: {
                                    mimeType: "application/pdf",
                                    data: pdfData
                                }
                            }
                        ]
                    }],
                    generationConfig: {
                        responseMimeType: "application/json",
                        responseSchema: {
                            type: "OBJECT",
                            properties: {
                                "story_text": { "type": "STRING" },
                                "choices": {
                                    "type": "ARRAY",
                                    "items": { "type": "STRING" }
                                }
                            }
                        }
                    }
                });

                const responseData = JSON.parse(result.candidates[0].content.parts[0].text);
                res.status(200).json(responseData);

            // الحالة الثانية: توليد الجزء التالي من القصة بناءً على اختيار المستخدم
            } else if (storySoFar && userChoice) {
                const prompt = `
                    أنت مؤلف قصص خيالية موهوب. سأعطيك جزءًا من قصة، وقرارًا اتخذه البطل. مهمتك هي كتابة الجزء التالي من القصة باللغة العربية الفصحى مع لمسة من اللهجة المصرية في الحوار إذا لزم الأمر.
                    بعد كتابة الجزء الجديد من القصة، قم باقتراح ثلاثة قرارات جديدة يختار منها القارئ.
                    أعطني إجابتك على شكل JSON فقط، دون أي مقدمات أو خاتمات. يجب أن يكون الـ JSON بهذا التنسيق:
                    {
                      "story_text": "الجزء الجديد من القصة هنا.",
                      "choices": [
                        "القرار الأول",
                        "القرار الثاني",
                        "القرار الثالث"
                      ]
                    }

                    إليك القصة السابقة:
                    "${storySoFar}"

                    وقرار البطل كان:
                    "${userChoice}"

                    الآن، اكتب الجزء التالي من القصة واقترح الخيارات.
                `;

                const result = await model.generateContent({
                    contents: [{
                        role: "user",
                        parts: [{ text: prompt }]
                    }],
                    generationConfig: {
                        responseMimeType: "application/json",
                        responseSchema: {
                            type: "OBJECT",
                            properties: {
                                "story_text": { "type": "STRING" },
                                "choices": {
                                    "type": "ARRAY",
                                    "items": { "type": "STRING" }
                                }
                            }
                        }
                    }
                });
                
                const responseData = JSON.parse(result.candidates[0].content.parts[0].text);
                res.status(200).json(responseData);

            } else {
                res.status(400).json({ error: "الطلب غير صالح." });
            }

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: "حدث خطأ أثناء توليد القصة." });
        }
    } else {
        res.status(405).send('Method Not Allowed');
    }
};