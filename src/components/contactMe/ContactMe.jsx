import Container from "../container/Container";

export default function ContactMe() {
  return (
    <>
      <Container>
        <div id="contact" data-aos="fade-up" className="py-[100px] md:w-full w-screen px-2 md:px-0 ">
          <div className="text-center">
            <h2 className="font-inter font-extrabold text-[28px] md:text-[45px] text-headingColor">
              Get In Touch
            </h2>
            <span
              className="text-gradient font-poppins font-semibold text-[14px] mb-[40px]"
            >
              Lets work together
            </span>
          </div>
          <div className="mt-10 flex flex-col gap-y-5 items-center ">
            <div className="relative w-screen md:w-[400px] md:px-0 px-5">
              <input
                type="text"
                id="name"
                className="block px-2.5 pb-2.5 pt-4 w-full text-sm text-detailsColor bg-transparent rounded-lg border-1 border-borderColor appearance-noneName focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 peer"
                placeholder=" "
              />
              <label
                htmlFor="name"
                className="absolute text-sm text-headingColor duration-300 transform -translate-y-4 scale-75 top-2 z-10 origin-[0] bg-bg px-2 peer-focus:px-2 peer-focus:text-headingColor peer-placeholder-shown:left-6 peer-placeholder-shown:scale-100 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:top-1/2 peer-focus:top-2 peer-focus:scale-75 peer-focus:-translate-y-4 rtl:peer-focus:translate-x-1/4 rtl:peer-focus:left-auto start-1"
              >
                Name
              </label>
            </div>
            <div className="relative w-screen md:w-[400px] md:px-0 px-5">
              <input
                type="email"
                id="email"
                className="block px-2.5 pb-2.5 pt-4 w-full text-sm text-detailsColor bg-transparent rounded-lg border-1 border-borderColor appearance-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 peer"
                placeholder=" "
              />
              <label
                htmlFor="email"
                className="absolute text-sm text-headingColor duration-300 transform -translate-y-4 scale-75 top-2 z-10 peer-placeholder-shown:left-6 md:peer-placeholder-shown:left-5 origin-[0] bg-bg px-2 peer-focus:px-2 peer-focus:text-headingColor peer-placeholder-shown:scale-100 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:top-1/2 peer-focus:top-2 peer-focus:scale-75 peer-focus:-translate-y-4 rtl:peer-focus:translate-x-1/4 rtl:peer-focus:left-auto start-1"
              >
                Email
              </label>
            </div>
            <div className=" w-screen md:w-[400px] mt-5 md:px-0 px-5">
              <label
                htmlFor="message"
                className="block mb-2 text-[14px] font-medium text-headingColor font-poppins"
              >
                Your message
              </label>
              <textarea
                id="message"
                rows="4"
                className="block p-2.5 w-full text-sm text-detailsColor bg-bg rounded-lg border border-borderColor focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                placeholder="Write your message here..."
              ></textarea>
            </div>
            <button className="font-poppins font-normal text-[14px] text-navtext border-[1px] border-borderColor px-4 py-1 hover:bg-bghover cursor-pointer hover:text-bg duration-300 rounded-lg">Get in Touch</button>
          </div>
        </div>
      </Container>
    </>
  );
}
