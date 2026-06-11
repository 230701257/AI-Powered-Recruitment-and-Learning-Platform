import {
  useEffect,
  useState
} from "react";

import {
  useParams,
  useNavigate
} from "react-router-dom";

import {
  Container,
  Typography,
  TextField,
  Button,
  Card,
  CardContent
} from "@mui/material";

import {
  getCurrentQuestion,
  submitAnswer
} from "../services/interviewService";

const InterviewPage = () => {

  const { interviewId } =
    useParams();

  const navigate =
    useNavigate();

  const [question,
    setQuestion] =
      useState<any>(null);

  const [answer,
    setAnswer] =
      useState("");

  useEffect(() => {

    loadQuestion();

  }, []);

  const loadQuestion =
    async () => {

      const data =
        await getCurrentQuestion(
          Number(interviewId)
        );

      setQuestion(data);

    };

  const handleSubmit =
    async () => {

      const result =
        await submitAnswer(
          Number(interviewId),
          question.currentQuestionId,
          answer
        );

      if (
        result.interviewCompleted
      ) {

        alert(
          "Interview Completed"
        );

        navigate(
  "/interview-result"
);

      } else {

        setAnswer("");

        await loadQuestion();

      }

    };

  if (!question) {

    return <h2>Loading...</h2>;

  }

  return (

    <Container sx={{ mt: 4 }}>

      <Card>

        <CardContent>

          <Typography
            variant="h5"
          >
            Question
          </Typography>

          <Typography
            sx={{ mt: 2 }}
          >
            {
              question.currentQuestion
            }
          </Typography>

          <TextField
            multiline
            rows={6}
            fullWidth
            sx={{ mt: 3 }}
            label="Your Answer"
            value={answer}
            onChange={(e) =>
              setAnswer(
                e.target.value
              )
            }
          />

          <Button
            variant="contained"
            sx={{ mt: 2 }}
            onClick={
              handleSubmit
            }
          >
            Submit Answer
          </Button>

        </CardContent>

      </Card>

    </Container>

  );

};

export default InterviewPage;